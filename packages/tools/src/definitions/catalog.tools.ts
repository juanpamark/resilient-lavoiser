import { z } from 'zod';
import type { ToolDefinition } from '../types/tool.interface.js';
import { asDbClient, isValidUuid, normalizeSearchText } from './_db-helpers.js';

// --- Tool 1: search_products ---
export const SearchProductsSchema = z.object({
  query: z
    .string()
    .optional()
    .describe('Término de búsqueda o palabra clave (ej: "churrasco", "limonada", "valoración")'),
  category: z
    .string()
    .optional()
    .describe('Filtrar por categoría del catálogo si el cliente menciona una sección'),
  only_available: z
    .boolean()
    .default(true)
    .describe('Si es true, prioriza productos disponibles hoy; también reporta agotados si coinciden exactamente'),
});

export type SearchProductsArgs = z.infer<typeof SearchProductsSchema>;

export const searchProductsTool: ToolDefinition<SearchProductsArgs> = {
  name: 'search_products',
  description:
    'Busca productos, platos o servicios reales en el catálogo del negocio por palabra clave o categoría. Retorna precios oficiales y disponibilidad en vivo.',
  schema: SearchProductsSchema,
  category: 'catalog',
  async execute(args, context) {
    const db = asDbClient(context.dbClient);

    if (db) {
      const { data, error } = await db
        .from('products')
        .select('id, name, description, price, category, is_available, metadata')
        .eq('business_id', context.businessId)
        .eq('is_active', true)
        .order('category', { ascending: true })
        .order('name', { ascending: true })
        .limit(200);

      if (error) {
        throw new Error(`Error consultando catálogo: ${error.message}`);
      }

      const allProducts = Array.isArray(data) ? data : [];
      const qNorm = normalizeSearchText(args.query);
      const catNorm = normalizeSearchText(args.category);

      const matchesQuery = (p: any) => {
        if (catNorm) {
          const pCat = normalizeSearchText(p.category);
          if (!pCat.includes(catNorm) && !catNorm.includes(pCat)) {
            return false;
          }
        }
        if (!qNorm) return true;
        const haystack = normalizeSearchText(
          `${p.name || ''} ${p.description || ''} ${p.category || ''} ${p.metadata?.sku || ''}`
        );
        if (haystack.includes(qNorm)) return true;
        const tokens = qNorm.split(/\s+/).filter(t => t.length >= 3);
        return tokens.length > 0 && tokens.some(tok => haystack.includes(tok));
      };

      const matched = allProducts.filter(matchesQuery);
      const availableProducts = matched.filter(p => Boolean(p.is_available));
      const unavailableMatches = matched.filter(p => !p.is_available);

      const selected = args.only_available ? availableProducts : matched;

      return {
        searched_for: {
          query: args.query || null,
          category: args.category || null,
          only_available: args.only_available,
        },
        tenant_scope: context.businessId,
        total_found: selected.length,
        products: selected.slice(0, 30).map((p: any) => ({
          id: p.id,
          name: p.name,
          price: Number(p.price),
          category: p.category || 'General',
          is_available: Boolean(p.is_available),
          description: p.description || '',
          sku: p.metadata?.sku || undefined,
        })),
        ...(unavailableMatches.length > 0
          ? {
              sold_out_matches: unavailableMatches.slice(0, 10).map((p: any) => ({
                id: p.id,
                name: p.name,
                category: p.category || 'General',
                is_available: false,
                note: 'Producto temporalmente agotado; no ofrecer como disponible.',
              })),
            }
          : {}),
      };
    }

    // Standalone unit-test fallback when no dbClient is injected
    return {
      searched_for: {
        query: args.query || null,
        category: args.category || null,
        only_available: args.only_available,
      },
      tenant_scope: context.businessId,
      products: [],
      note: 'Sin cliente de base de datos conectado en este entorno de prueba.',
    };
  },
};

// --- Tool 2: get_product_details ---
export const GetProductDetailsSchema = z.object({
  product_id: z.string().optional().describe('ID único (UUID) del producto si se conoce'),
  product_name: z.string().optional().describe('Nombre del producto o servicio a consultar'),
});

export type GetProductDetailsArgs = z.infer<typeof GetProductDetailsSchema>;

export const getProductDetailsTool: ToolDefinition<GetProductDetailsArgs> = {
  name: 'get_product_details',
  description:
    'Obtiene la ficha detallada de un producto o servicio específico del catálogo, incluyendo precio exacto, descripción y estado de disponibilidad.',
  schema: GetProductDetailsSchema,
  category: 'catalog',
  async execute(args, context) {
    const db = asDbClient(context.dbClient);

    if (db) {
      if (isValidUuid(args.product_id)) {
        const { data } = await db
          .from('products')
          .select('id, name, description, price, category, is_available, metadata')
          .eq('business_id', context.businessId)
          .eq('is_active', true)
          .eq('id', args.product_id)
          .maybeSingle();

        if (data) {
          return {
            found: true,
            product: {
              id: data.id,
              name: data.name,
              price: Number(data.price),
              category: data.category || 'General',
              description: data.description || '',
              is_available: Boolean(data.is_available),
              business_id: context.businessId,
              metadata: data.metadata || {},
            },
          };
        }
      }

      if (args.product_name) {
        const target = normalizeSearchText(args.product_name);
        const { data } = await db
          .from('products')
          .select('id, name, description, price, category, is_available, metadata')
          .eq('business_id', context.businessId)
          .eq('is_active', true)
          .limit(200);

        const list = Array.isArray(data) ? data : [];
        const match =
          list.find(p => normalizeSearchText(p.name) === target) ||
          list.find(p => normalizeSearchText(p.name).includes(target)) ||
          list.find(p => target.includes(normalizeSearchText(p.name)));

        if (match) {
          return {
            found: true,
            product: {
              id: match.id,
              name: match.name,
              price: Number(match.price),
              category: match.category || 'General',
              description: match.description || '',
              is_available: Boolean(match.is_available),
              business_id: context.businessId,
              metadata: match.metadata || {},
            },
          };
        }
      }

      return {
        found: false,
        product: null,
        message: 'No se encontró un producto activo con ese identificador o nombre en el catálogo.',
      };
    }

    return {
      found: false,
      product: null,
      business_id: context.businessId,
    };
  },
};
