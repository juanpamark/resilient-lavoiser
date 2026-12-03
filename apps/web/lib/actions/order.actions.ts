'use server';

import { revalidatePath } from 'next/cache';
import { requireTenantContext } from '../supabase/auth-context';
import { createAdminClient } from '../supabase/admin';
import { TokenCrypto, type IndustryType } from '@platform/core';
import { WhatsAppClient } from '@platform/channels';

export interface DashboardOrderItem {
  name: string;
  quantity: number;
  price: number;
  notes?: string;
}

export interface DashboardOrder {
  id: string;
  code: string;
  customerName: string;
  phone: string;
  items: DashboardOrderItem[];
  subtotal: number;
  total: number;
  status: 'pending' | 'confirmed' | 'in_preparation' | 'delivered' | 'cancelled';
  deliveryAddress: string;
  time: string;
  paymentMethod: string;
  notes?: string;
  createdAt: string;
}

export interface DashboardAppointment {
  id: string;
  code: string;
  serviceOrReason: string;
  staffOrResource?: string | null;
  partySize: number;
  startsAt: string;
  endsAt: string;
  status: 'pending' | 'confirmed' | 'completed' | 'cancelled' | 'no_show';
  customerName: string;
  customerPhone: string;
  notes?: string | null;
}

export async function getOperationsBoardAction(): Promise<{
  success: boolean;
  businessId?: string;
  businessName?: string;
  industry?: IndustryType;
  orders: DashboardOrder[];
  appointments: DashboardAppointment[];
  error?: string;
}> {
  try {
    const ctx = await requireTenantContext();

    const [{ data: dbOrders, error: orderError }, { data: dbAppointments, error: aptError }] =
      await Promise.all([
        ctx.db
          .from('orders')
          .select(`
            id,
            business_id,
            status,
            subtotal,
            total,
            delivery_info,
            notes,
            created_at,
            customers (
              id,
              display_name,
              phone
            ),
            order_items (
              id,
              product_name,
              quantity,
              unit_price,
              customizations
            )
          `)
          .eq('business_id', ctx.businessId)
          .order('created_at', { ascending: false })
          .limit(60),
        ctx.db
          .from('appointments')
          .select('*')
          .eq('business_id', ctx.businessId)
          .order('starts_at', { ascending: true })
          .limit(60),
      ]);

    if (orderError) {
      return {
        success: false,
        orders: [],
        appointments: [],
        error: orderError.message,
      };
    }

    if (aptError) {
      return {
        success: false,
        orders: [],
        appointments: [],
        error: aptError.message,
      };
    }

    const orders: DashboardOrder[] = (dbOrders || []).map((ord: any) => {
      const customer = ord.customers as any;
      const items: DashboardOrderItem[] = (ord.order_items || []).map((it: any) => ({
        name: it.product_name,
        quantity: Number(it.quantity) || 1,
        price: Number(it.unit_price) || 0,
        notes: it.customizations?.notes || undefined,
      }));

      const delivery = (ord.delivery_info as Record<string, any>) || {};
      const timeStr = ord.created_at
        ? new Date(ord.created_at).toLocaleTimeString('es-CO', {
            hour: '2-digit',
            minute: '2-digit',
          })
        : '';

      return {
        id: ord.id,
        code: `#${ord.id.slice(0, 6).toUpperCase()}`,
        customerName:
          customer?.display_name || delivery.customer_name || 'Cliente WhatsApp',
        phone: customer?.phone || delivery.phone || '',
        items,
        subtotal: Number(ord.subtotal) || 0,
        total: Number(ord.total) || 0,
        status: ord.status || 'pending',
        deliveryAddress: delivery.address || 'Por confirmar',
        time: timeStr,
        paymentMethod: delivery.payment_method || 'Por confirmar',
        notes: ord.notes || undefined,
        createdAt: ord.created_at,
      };
    });

    const appointments: DashboardAppointment[] = (dbAppointments || []).map((apt: any) => ({
      id: apt.id,
      code: `APT-${apt.id.slice(0, 5).toUpperCase()}`,
      serviceOrReason: apt.service_or_reason,
      staffOrResource: apt.staff_or_resource,
      partySize: Number(apt.party_size) || 1,
      startsAt: apt.starts_at,
      endsAt: apt.ends_at,
      status: apt.status || 'confirmed',
      customerName: apt.customer_name,
      customerPhone: apt.customer_phone,
      notes: apt.notes,
    }));

    return {
      success: true,
      businessId: ctx.businessId,
      businessName: ctx.businessName,
      industry: ctx.industry,
      orders,
      appointments,
    };
  } catch (err: unknown) {
    return {
      success: false,
      orders: [],
      appointments: [],
      error: err instanceof Error ? err.message : 'Error cargando tablero operativo',
    };
  }
}

export async function getOrdersAction(): Promise<{
  success: boolean;
  data: DashboardOrder[];
  error?: string;
}> {
  const res = await getOperationsBoardAction();
  return {
    success: res.success,
    data: res.orders,
    error: res.error,
  };
}

export async function updateOrderStatusAction(
  orderId: string,
  newStatus: 'pending' | 'confirmed' | 'in_preparation' | 'delivered' | 'cancelled',
  notifyCustomer = false
): Promise<{ success: boolean; error?: string }> {
  try {
    const ctx = await requireTenantContext();

    const { data: updatedOrder, error } = await ctx.db
      .from('orders')
      .update({ status: newStatus, updated_at: new Date().toISOString() })
      .eq('id', orderId)
      .eq('business_id', ctx.businessId)
      .select('id, delivery_info, total')
      .single();

    if (error) {
      return { success: false, error: error.message };
    }

    if (notifyCustomer && updatedOrder) {
      const phone = (updatedOrder.delivery_info as any)?.phone;
      if (phone) {
        try {
          const admin = createAdminClient();
          const { data: conn } = await admin
            .from('channel_connections')
            .select('channel_account_id, access_token_encrypted')
            .eq('business_id', ctx.businessId)
            .eq('channel_type', 'whatsapp')
            .eq('is_active', true)
            .maybeSingle();

          if (conn?.channel_account_id && conn.access_token_encrypted) {
            const statusLabels: Record<string, string> = {
              confirmed: 'ha sido confirmado',
              in_preparation: 'ya está en preparación',
              delivered: 'fue despachado / entregado',
              cancelled: 'ha sido cancelado',
            };
            const label = statusLabels[newStatus];
            if (label) {
              const wa = new WhatsAppClient();
              await wa.sendTextMessage(
                conn.channel_account_id,
                phone,
                `Hola, te informamos desde ${ctx.businessName} que tu pedido #${orderId
                  .slice(0, 6)
                  .toUpperCase()} ${label}.`,
                TokenCrypto.decrypt(conn.access_token_encrypted)
              );
            }
          }
        } catch {
          // Non-blocking notification
        }
      }
    }

    revalidatePath('/business/orders');
    revalidatePath('/business/dashboard');
    revalidatePath('/business', 'layout');
    return { success: true };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error al actualizar pedido';
    return { success: false, error: message };
  }
}

export async function updateAppointmentStatusAction(
  appointmentId: string,
  newStatus: 'pending' | 'confirmed' | 'completed' | 'cancelled' | 'no_show'
): Promise<{ success: boolean; error?: string }> {
  try {
    const ctx = await requireTenantContext();

    const { error } = await ctx.db
      .from('appointments')
      .update({ status: newStatus, updated_at: new Date().toISOString() })
      .eq('id', appointmentId)
      .eq('business_id', ctx.businessId);

    if (error) return { success: false, error: error.message };

    revalidatePath('/business/orders');
    revalidatePath('/business/dashboard');
    revalidatePath('/business', 'layout');
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Error actualizando reserva/cita',
    };
  }
}

export async function createManualAppointmentAction(input: {
  serviceOrReason: string;
  customerName: string;
  customerPhone: string;
  date: string;
  time: string;
  partySize?: number;
  staffOrResource?: string;
  notes?: string;
}): Promise<{ success: boolean; error?: string }> {
  try {
    const ctx = await requireTenantContext();

    if (!input.customerName.trim() || !input.serviceOrReason.trim() || !input.date || !input.time) {
      return { success: false, error: 'Completa nombre, servicio/motivo, fecha y hora.' };
    }

    const startsAt = new Date(`${input.date}T${input.time}:00-05:00`);
    const endsAt = new Date(startsAt.getTime() + 60 * 60 * 1000);

    const { error } = await ctx.db.from('appointments').insert({
      business_id: ctx.businessId,
      service_or_reason: input.serviceOrReason.trim(),
      staff_or_resource: input.staffOrResource?.trim() || null,
      party_size: Math.max(1, Number(input.partySize) || 1),
      starts_at: startsAt.toISOString(),
      ends_at: endsAt.toISOString(),
      status: 'confirmed',
      customer_name: input.customerName.trim(),
      customer_phone: input.customerPhone.trim() || 'Sin teléfono',
      notes: input.notes?.trim() || null,
    });

    if (error) return { success: false, error: error.message };

    revalidatePath('/business/orders');
    revalidatePath('/business/dashboard');
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Error registrando cita/reserva',
    };
  }
}
