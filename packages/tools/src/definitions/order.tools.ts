import { z } from 'zod';
import type { ToolDefinition } from '../types/tool.interface.js';
import {
  asDbClient,
  isValidUuid,
  normalizeSearchText,
  type SupabaseLikeClient,
} from './_db-helpers.js';

export const OrderItemInputSchema = z.object({
  product_id: z.string().optional().describe('ID único del producto en catálogo si se conoce'),
  product_name: z.string().min(1).describe('Nombre exacto del producto en catálogo'),
  quantity: z.number().int().positive().describe('Cantidad de unidades'),
  unit_price: z
    .number()
    .nonnegative()
    .optional()
    .describe('Precio unitario referencial (será validado contra el catálogo oficial del negocio)'),
  notes: z.string().optional().describe('Especificaciones o modificaciones (ej: sin cebolla, término medio)'),
});

export type OrderItemInput = z.infer<typeof OrderItemInputSchema>;

interface VerifiedLineItem {
  product_id: string | null;
  product_name: string;
  quantity: number;
  unit_price: number;
  total: number;
  notes?: string;
  price_adjusted?: boolean;
}

async function resolveVerifiedOrderItems(
  db: SupabaseLikeClient | null,
  businessId: string,
  items: OrderItemInput[]
): Promise<
  | { ok: true; items: VerifiedLineItem[] }
  | {
      ok: false;
      code: 'PRODUCT_UNAVAILABLE' | 'PRODUCT_NOT_FOUND' | 'MISSING_UNIT_PRICE';
      message: string;
      unavailableItems?: string[];
      unknownItems?: string[];
    }
> {
  if (!db) {
    // Pure in-memory math mode for unit tests without DB client
    const resolved: VerifiedLineItem[] = [];
    for (const item of items) {
      if (item.unit_price === undefined) {
        return {
          ok: false,
          code: 'MISSING_UNIT_PRICE',
          message: `Falta unit_price para "${item.product_name}".`,
        };
      }
      const total = item.quantity * item.unit_price;
      resolved.push({
        product_id: item.product_id || null,
        product_name: item.product_name,
        quantity: item.quantity,
        unit_price: item.unit_price,
        total,
        notes: item.notes,
      });
    }
    return { ok: true, items: resolved };
  }

  const { data: catalogRows, error } = await db
    .from('products')
    .select('id, name, price, is_available')
    .eq('business_id', businessId)
    .eq('is_active', true);

  if (error) {
    throw new Error(`Error validando catálogo para el pedido: ${error.message}`);
  }

  const catalog = Array.isArray(catalogRows) ? catalogRows : [];
  const unavailableItems: string[] = [];
  const unknownItems: string[] = [];
  const resolved: VerifiedLineItem[] = [];

  for (const item of items) {
    const targetNorm = normalizeSearchText(item.product_name);
    const matched =
      (item.product_id ? catalog.find(p => p.id === item.product_id) : undefined) ||
      catalog.find(p => normalizeSearchText(p.name) === targetNorm) ||
      catalog.find(p => normalizeSearchText(p.name).includes(targetNorm)) ||
      catalog.find(p => targetNorm.includes(normalizeSearchText(p.name)));

    if (!matched) {
      unknownItems.push(item.product_name);
      continue;
    }

    if (!matched.is_available) {
      unavailableItems.push(matched.name);
      continue;
    }

    const authoritativePrice = Number(matched.price);
    const priceAdjusted =
      item.unit_price !== undefined && Math.abs(item.unit_price - authoritativePrice) > 0.01;

    resolved.push({
      product_id: matched.id,
      product_name: matched.name,
      quantity: item.quantity,
      unit_price: authoritativePrice,
      total: item.quantity * authoritativePrice,
      notes: item.notes,
      ...(priceAdjusted ? { price_adjusted: true } : {}),
    });
  }

  if (unavailableItems.length > 0) {
    return {
      ok: false,
      code: 'PRODUCT_UNAVAILABLE',
      unavailableItems,
      message: `Los siguientes productos están agotados en este momento y no pueden ordenarse: ${unavailableItems.join(', ')}.`,
    };
  }

  if (unknownItems.length > 0) {
    return {
      ok: false,
      code: 'PRODUCT_NOT_FOUND',
      unknownItems,
      message: `No se encontraron en el catálogo oficial los siguientes productos: ${unknownItems.join(', ')}. Usa search_products primero.`,
    };
  }

  return { ok: true, items: resolved };
}

// --- Tool 1: calculate_order ---
export const CalculateOrderSchema = z.object({
  items: z.array(OrderItemInputSchema).min(1).describe('Lista de productos a incluir en el pedido'),
  delivery_fee: z.number().nonnegative().default(0).describe('Costo de envío o domicilio si aplica'),
  tax_rate: z
    .number()
    .min(0)
    .max(1)
    .default(0.0)
    .describe('Tasa de impuesto adicional (ej: 0.19 para IVA, 0 si precios ya incluyen impuesto)'),
});

export type CalculateOrderArgs = z.infer<typeof CalculateOrderSchema>;

export const calculateOrderTool: ToolDefinition<CalculateOrderArgs> = {
  name: 'calculate_order',
  description:
    'Verifica precios oficiales en el catálogo del negocio y calcula con exactitud matemática subtotal, impuestos, domicilio y total antes de confirmar el pedido.',
  schema: CalculateOrderSchema,
  category: 'order',
  async execute(args, context) {
    const db = asDbClient(context?.dbClient);
    const verification = await resolveVerifiedOrderItems(db, context.businessId, args.items);

    if (!verification.ok) {
      return {
        success: false,
        error: verification.code,
        message: verification.message,
        unavailable_items: verification.unavailableItems,
        unknown_items: verification.unknownItems,
      };
    }

    const subtotal = verification.items.reduce((sum, item) => sum + item.total, 0);
    const tax = Math.round(subtotal * args.tax_rate);
    const total = subtotal + tax + args.delivery_fee;

    return {
      success: true,
      items: verification.items,
      subtotal,
      tax,
      delivery_fee: args.delivery_fee,
      total,
      currency: 'COP',
    };
  },
};

// --- Tool 2: create_order ---
export const CreateOrderSchema = z.object({
  items: z.array(OrderItemInputSchema).min(1).describe('Lista final confirmada de productos'),
  customer_name: z.string().optional().describe('Nombre del cliente que recibe el pedido'),
  delivery_address: z.string().min(5).describe('Dirección completa de entrega o indicación "Recoger en sede"'),
  contact_phone: z.string().min(7).describe('Teléfono o WhatsApp de contacto para la entrega'),
  payment_method: z
    .enum(['efectivo', 'transferencia', 'tarjeta_contraentrega', 'enlace_de_pago'])
    .describe('Método de pago acordado con el cliente'),
  delivery_fee: z.number().nonnegative().optional().describe('Costo de domicilio aplicable al pedido'),
  notes: z.string().optional().describe('Notas adicionales para preparación o entrega'),
});

export type CreateOrderArgs = z.infer<typeof CreateOrderSchema>;

export const createOrderTool: ToolDefinition<CreateOrderArgs> = {
  name: 'create_order',
  description:
    'Registra formalmente un pedido verificado en la base de datos cuando el cliente ya confirmó productos, dirección, teléfono y método de pago.',
  schema: CreateOrderSchema,
  category: 'order',
  async execute(args, context) {
    const db = asDbClient(context.dbClient);
    const verification = await resolveVerifiedOrderItems(db, context.businessId, args.items);

    if (!verification.ok) {
      return {
        success: false,
        error: verification.code,
        message: verification.message,
        unavailable_items: verification.unavailableItems,
        unknown_items: verification.unknownItems,
      };
    }

    const subtotal = verification.items.reduce((sum, item) => sum + item.total, 0);
    const deliveryFee = args.delivery_fee ?? 0;
    const total = subtotal + deliveryFee;

    // Simulator dryRun mode: validate real catalog & prices without inserting kitchen rows
    if (context.dryRun || !db) {
      const simulatedId = context.dryRun
        ? `SIM-${Date.now().toString(36).toUpperCase()}`
        : `ord-${Date.now().toString(36)}`;
      return {
        success: true,
        simulated: Boolean(context.dryRun),
        order_id: simulatedId,
        business_id: context.businessId,
        conversation_id: context.conversationId,
        status: 'pending',
        items: verification.items,
        summary: {
          item_count: verification.items.reduce((acc, i) => acc + i.quantity, 0),
          subtotal,
          delivery_fee: deliveryFee,
          total,
          delivery_address: args.delivery_address,
          payment_method: args.payment_method,
        },
        message: context.dryRun
          ? `[Simulador] Pedido validado con precios reales (#${simulatedId}) por $${total.toLocaleString('es-CO')}. En producción se registrará directamente en el tablero de Pedidos.`
          : `¡Pedido registrado con éxito! Código: #${simulatedId}.`,
      };
    }

    // Resolve or create customer row so `orders.customer_id` (NOT NULL) is always satisfied
    let customerId = isValidUuid(context.customerId) ? context.customerId : null;
    if (!customerId) {
      const cleanPhone = args.contact_phone.trim();
      const channelType = context.channelType || 'whatsapp';
      const { data: existingCustomer } = await db
        .from('customers')
        .select('id')
        .eq('business_id', context.businessId)
        .eq('channel_type', channelType)
        .eq('external_id', cleanPhone)
        .maybeSingle();

      if (existingCustomer?.id) {
        customerId = existingCustomer.id;
      } else {
        const { data: createdCustomer, error: custErr } = await db
          .from('customers')
          .insert({
            business_id: context.businessId,
            external_id: cleanPhone,
            channel_type: channelType,
            display_name: args.customer_name?.trim() || cleanPhone,
            phone: cleanPhone,
          })
          .select('id')
          .single();

        if (custErr || !createdCustomer?.id) {
          throw new Error(`No fue posible asociar el cliente al pedido: ${custErr?.message || 'unknown'}`);
        }
        customerId = createdCustomer.id;
      }
    }

    // Insert real order
    const { data: createdOrder, error: orderError } = await db
      .from('orders')
      .insert({
        business_id: context.businessId,
        customer_id: customerId,
        conversation_id: isValidUuid(context.conversationId) ? context.conversationId : null,
        status: 'pending',
        subtotal,
        tax: 0,
        total,
        delivery_info: {
          address: args.delivery_address,
          phone: args.contact_phone,
          payment_method: args.payment_method,
          customer_name: args.customer_name || null,
          delivery_fee: deliveryFee,
        },
        notes: args.notes || null,
      })
      .select('id, status, created_at')
      .single();

    if (orderError || !createdOrder?.id) {
      throw new Error(`Error creando el pedido en base de datos: ${orderError?.message || 'unknown'}`);
    }

    // Insert order items
    const orderItemsPayload = verification.items.map(item => ({
      order_id: createdOrder.id,
      product_id: isValidUuid(item.product_id) ? item.product_id : null,
      product_name: item.product_name,
      quantity: item.quantity,
      unit_price: item.unit_price,
      total_price: item.total,
      customizations: item.notes ? { notes: item.notes } : {},
    }));

    const { error: itemsError } = await db.from('order_items').insert(orderItemsPayload);
    if (itemsError) {
      throw new Error(`Error registrando ítems del pedido: ${itemsError.message}`);
    }

    const orderCode = createdOrder.id.slice(0, 8).toUpperCase();

    return {
      success: true,
      order_id: createdOrder.id,
      order_code: `#${orderCode}`,
      business_id: context.businessId,
      conversation_id: context.conversationId,
      status: createdOrder.status,
      items: verification.items,
      summary: {
        item_count: verification.items.reduce((acc, i) => acc + i.quantity, 0),
        subtotal,
        delivery_fee: deliveryFee,
        total,
        delivery_address: args.delivery_address,
        payment_method: args.payment_method,
      },
      message: `¡Pedido confirmado con éxito! Código: #${orderCode}. Ya se encuentra en preparación.`,
    };
  },
};
