'use server';

import { revalidatePath } from 'next/cache';
import { WhatsAppClient } from '@platform/channels';
import { ConversationStateMachine, TokenCrypto, type IndustryType } from '@platform/core';
import { requireTenantContext } from '../supabase/auth-context';
import { createAdminClient } from '../supabase/admin';

export interface InboxMessage {
  id: string;
  role: 'user' | 'assistant' | 'human_agent' | 'system' | 'tool';
  content: string;
  contentType?: string;
  time: string;
  createdAt?: string;
  modelUsed?: string | null;
}

export interface InboxConversation {
  id: string;
  customerId: string;
  customerName: string;
  phone: string;
  email?: string;
  tags: string[];
  notes: string;
  status: 'active' | 'waiting_for_human' | 'human_active' | 'closed';
  handoffReason?: string;
  handoffUrgency?: 'low' | 'medium' | 'high';
  handoffSummary?: string;
  lastMessage: string;
  time: string;
  lastMessageAt?: string;
  messages: InboxMessage[];
}

export interface SendHumanMessageResult {
  success: boolean;
  messageId?: string;
  dispatchedToWhatsApp?: boolean;
  warning?: string;
  error?: string;
}

const whatsappClient = new WhatsAppClient();

export async function getInboxConversationsAction(): Promise<{
  success: boolean;
  businessId?: string;
  businessName?: string;
  industry?: IndustryType;
  operatorEmail?: string;
  whatsappConnected?: boolean;
  data: InboxConversation[];
  error?: string;
}> {
  try {
    const ctx = await requireTenantContext();

    const [{ data: dbConversations, error: convError }, { data: waConn }] =
      await Promise.all([
        ctx.db
          .from('conversations')
          .select(`
            id,
            business_id,
            status,
            last_message_at,
            customer_id,
            metadata,
            customers (
              id,
              display_name,
              phone,
              profile
            )
          `)
          .eq('business_id', ctx.businessId)
          .order('last_message_at', { ascending: false })
          .limit(50),
        ctx.db
          .from('v_channel_connections_safe')
          .select('id, is_active')
          .eq('business_id', ctx.businessId)
          .eq('channel_type', 'whatsapp')
          .eq('is_active', true)
          .limit(1)
          .maybeSingle(),
      ]);

    if (convError) {
      return {
        success: false,
        data: [],
        error: convError.message,
      };
    }

    if (!dbConversations || dbConversations.length === 0) {
      return {
        success: true,
        businessId: ctx.businessId,
        businessName: ctx.businessName,
        industry: ctx.industry,
        operatorEmail: ctx.email,
        whatsappConnected: Boolean(waConn?.is_active),
        data: [],
      };
    }

    const conversationIds = dbConversations.map((c: any) => c.id);
    const { data: dbMessages } = await ctx.db
      .from('messages')
      .select('id, conversation_id, role, content, content_type, model_used, created_at')
      .eq('business_id', ctx.businessId)
      .in('conversation_id', conversationIds)
      .order('created_at', { ascending: true });

    const messagesByConv: Record<string, InboxMessage[]> = {};
    for (const m of dbMessages || []) {
      if (m.role === 'tool') continue;
      if (!messagesByConv[m.conversation_id]) {
        messagesByConv[m.conversation_id] = [];
      }
      const timeStr = m.created_at
        ? new Date(m.created_at).toLocaleTimeString('es-CO', {
            hour: '2-digit',
            minute: '2-digit',
          })
        : '';
      messagesByConv[m.conversation_id]!.push({
        id: m.id,
        role: m.role as InboxMessage['role'],
        content: m.content,
        contentType: m.content_type,
        time: timeStr,
        createdAt: m.created_at,
        modelUsed: m.model_used,
      });
    }

    const formatted: InboxConversation[] = dbConversations.map((c: any) => {
      const msgs = messagesByConv[c.id] || [];
      const lastMsg = msgs[msgs.length - 1];
      const timeStr = c.last_message_at
        ? new Date(c.last_message_at).toLocaleTimeString('es-CO', {
            hour: '2-digit',
            minute: '2-digit',
          })
        : '';

      const customer = c.customers as any;
      const profile = (customer?.profile as Record<string, any>) || {};
      const meta = (c.metadata as Record<string, any>) || {};

      const customerName =
        customer?.display_name ||
        meta.customer_name ||
        `Cliente ${customer?.phone ? customer.phone.slice(-4) : c.id.slice(0, 4)}`;

      return {
        id: c.id,
        customerId: c.customer_id,
        customerName,
        phone: customer?.phone || meta.customer_phone || '',
        email: profile.email || '',
        tags: Array.isArray(profile.tags) ? profile.tags : [],
        notes: typeof profile.notes === 'string' ? profile.notes : '',
        status: (c.status || 'active') as InboxConversation['status'],
        handoffReason: meta.handoff_reason || undefined,
        handoffUrgency: meta.handoff_urgency || undefined,
        handoffSummary: meta.handoff_summary || undefined,
        lastMessage: lastMsg?.content || 'Conversación iniciada',
        time: timeStr,
        lastMessageAt: c.last_message_at,
        messages: msgs,
      };
    });

    return {
      success: true,
      businessId: ctx.businessId,
      businessName: ctx.businessName,
      industry: ctx.industry,
      operatorEmail: ctx.email,
      whatsappConnected: Boolean(waConn?.is_active),
      data: formatted,
    };
  } catch (err: unknown) {
    return {
      success: false,
      data: [],
      error: err instanceof Error ? err.message : 'Error cargando bandeja de conversaciones',
    };
  }
}

export async function sendHumanMessageAction(params: {
  conversationId: string;
  content: string;
  customerPhone: string;
}): Promise<SendHumanMessageResult> {
  try {
    const ctx = await requireTenantContext();
    const text = params.content?.trim();

    if (!text) {
      return { success: false, error: 'El mensaje no puede estar vacío.' };
    }

    // Verify conversation belongs to this tenant
    const { data: conv } = await ctx.db
      .from('conversations')
      .select('id, status')
      .eq('id', params.conversationId)
      .eq('business_id', ctx.businessId)
      .maybeSingle();

    if (!conv) {
      return { success: false, error: 'Conversación no encontrada en este negocio.' };
    }

    let dispatchedToWhatsApp = false;
    let warning: string | undefined;

    // Resolve tenant's encrypted WhatsApp credentials via admin client
    const admin = createAdminClient();
    const { data: waConn } = await admin
      .from('channel_connections')
      .select('channel_account_id, access_token_encrypted')
      .eq('business_id', ctx.businessId)
      .eq('channel_type', 'whatsapp')
      .eq('is_active', true)
      .maybeSingle();

    if (waConn?.channel_account_id && waConn.access_token_encrypted && params.customerPhone) {
      try {
        const accessToken = TokenCrypto.decrypt(waConn.access_token_encrypted);
        await whatsappClient.sendTextMessage(
          waConn.channel_account_id,
          params.customerPhone,
          text,
          accessToken
        );
        dispatchedToWhatsApp = true;
      } catch (waErr: any) {
        warning = `Mensaje registrado en bandeja, pero Meta Cloud API reportó: ${
          waErr?.message || 'Error de envío'
        }`;
      }
    } else {
      warning =
        'Mensaje guardado en el historial. Conecta tu línea en Canales WhatsApp para despacharlo por Meta Cloud API.';
    }

    const nowIso = new Date().toISOString();
    const { data: inserted, error: insertErr } = await ctx.db
      .from('messages')
      .insert({
        conversation_id: conv.id,
        business_id: ctx.businessId,
        role: 'human_agent',
        content_type: 'text',
        content: text,
        channel_metadata: {
          operator_id: ctx.userId,
          operator_email: ctx.email,
          dispatched_whatsapp: dispatchedToWhatsApp,
        },
        created_at: nowIso,
      })
      .select('id')
      .single();

    if (insertErr) {
      return { success: false, error: insertErr.message };
    }

    await ctx.db
      .from('conversations')
      .update({
        status: 'human_active',
        assigned_to: ctx.userId,
        last_message_at: nowIso,
      })
      .eq('id', conv.id)
      .eq('business_id', ctx.businessId);

    revalidatePath('/business/inbox');
    revalidatePath('/business', 'layout');

    return {
      success: true,
      messageId: inserted.id,
      dispatchedToWhatsApp,
      warning,
    };
  } catch (error: any) {
    return {
      success: false,
      error: error?.message || 'Error al enviar mensaje como asesor humano',
    };
  }
}

export async function claimConversationAction(params: {
  conversationId: string;
}): Promise<{ success: boolean; nextState: string; error?: string }> {
  try {
    const ctx = await requireTenantContext();
    const transition = ConversationStateMachine.transition('waiting_for_human', {
      type: 'OPERATOR_ASSIGNED',
      operatorId: ctx.userId,
    });

    const { error } = await ctx.db
      .from('conversations')
      .update({
        status: 'human_active',
        assigned_to: ctx.userId,
        last_message_at: new Date().toISOString(),
      })
      .eq('id', params.conversationId)
      .eq('business_id', ctx.businessId);

    if (error) return { success: false, nextState: 'waiting_for_human', error: error.message };

    revalidatePath('/business/inbox');
    revalidatePath('/business', 'layout');
    return {
      success: transition.valid,
      nextState: transition.nextState,
    };
  } catch (err: any) {
    return { success: false, nextState: 'active', error: err?.message };
  }
}

export async function releaseToBotAction(params: {
  conversationId: string;
}): Promise<{ success: boolean; nextState: string; error?: string }> {
  try {
    const ctx = await requireTenantContext();
    const transition = ConversationStateMachine.transition('human_active', {
      type: 'RELEASE_TO_BOT',
    });

    const { error } = await ctx.db
      .from('conversations')
      .update({
        status: 'active',
        assigned_to: null,
        last_message_at: new Date().toISOString(),
      })
      .eq('id', params.conversationId)
      .eq('business_id', ctx.businessId);

    if (error) return { success: false, nextState: 'human_active', error: error.message };

    revalidatePath('/business/inbox');
    revalidatePath('/business', 'layout');
    return {
      success: transition.valid,
      nextState: transition.nextState,
    };
  } catch (err: any) {
    return { success: false, nextState: 'human_active', error: err?.message };
  }
}

export async function closeConversationAction(params: {
  conversationId: string;
}): Promise<{ success: boolean; nextState: string; error?: string }> {
  try {
    const ctx = await requireTenantContext();
    const nowIso = new Date().toISOString();

    const { error } = await ctx.db
      .from('conversations')
      .update({
        status: 'closed',
        closed_at: nowIso,
        last_message_at: nowIso,
      })
      .eq('id', params.conversationId)
      .eq('business_id', ctx.businessId);

    if (error) return { success: false, nextState: 'active', error: error.message };

    revalidatePath('/business/inbox');
    revalidatePath('/business', 'layout');
    return {
      success: true,
      nextState: 'closed',
    };
  } catch (err: any) {
    return { success: false, nextState: 'active', error: err?.message };
  }
}

export async function updateCustomerProfileAction(params: {
  customerId: string;
  tags: string[];
  notes: string;
  email?: string;
}): Promise<{ success: boolean; error?: string }> {
  try {
    const ctx = await requireTenantContext();

    const { data: existing } = await ctx.db
      .from('customers')
      .select('profile')
      .eq('id', params.customerId)
      .eq('business_id', ctx.businessId)
      .maybeSingle();

    const mergedProfile = {
      ...((existing?.profile as Record<string, unknown>) || {}),
      tags: params.tags.map(t => t.trim()).filter(Boolean),
      notes: params.notes.trim(),
      ...(params.email !== undefined ? { email: params.email.trim() } : {}),
    };

    const { error } = await ctx.db
      .from('customers')
      .update({ profile: mergedProfile })
      .eq('id', params.customerId)
      .eq('business_id', ctx.businessId);

    if (error) return { success: false, error: error.message };

    revalidatePath('/business/inbox');
    return { success: true };
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'Error guardando ficha CRM del cliente',
    };
  }
}
