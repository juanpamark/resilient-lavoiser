'use server';

import crypto from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { requireTenantContext } from '../supabase/auth-context';
import { createAdminClient } from '../supabase/admin';
import { TokenCrypto } from '@platform/core';
import { WhatsAppClient } from '@platform/channels';

export interface SafeChannelConnection {
  id: string;
  businessId: string;
  channelAccountId: string;
  wabaId: string;
  phoneNumber: string;
  webhookVerifyToken: string;
  isActive: boolean;
  onboardingStatus: string;
  billingType: string;
  coexistenceEnabled: boolean;
  verifiedName?: string;
  maskedToken?: string;
  connectedAt?: string | null;
  recentWebhookEventsCount: number;
  lastWebhookAt?: string | null;
}

export async function getChannelConnectionAction(): Promise<{
  success: boolean;
  connection: SafeChannelConnection | null;
  suggestedVerifyToken: string;
  error?: string;
}> {
  try {
    const ctx = await requireTenantContext();
    const admin = createAdminClient();

    const { data: row, error } = await admin
      .from('channel_connections')
      .select(
        'id, business_id, channel_account_id, waba_id, phone_number, access_token_encrypted, webhook_verify_token, is_active, onboarding_status, billing_type, config, connected_at'
      )
      .eq('business_id', ctx.businessId)
      .eq('channel_type', 'whatsapp')
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) {
      return {
        success: false,
        connection: null,
        suggestedVerifyToken: `agz_${ctx.businessSlug.slice(0, 12)}`,
        error: error.message,
      };
    }

    const suggestedVerifyToken =
      row?.webhook_verify_token ||
      process.env.META_WEBHOOK_VERIFY_TOKEN ||
      `agz_${crypto.randomBytes(8).toString('hex')}`;

    if (!row) {
      return {
        success: true,
        connection: null,
        suggestedVerifyToken,
      };
    }

    // Fetch webhook health telemetry
    const { data: recentEvents, count } = await admin
      .from('webhook_events')
      .select('created_at', { count: 'exact' })
      .eq('business_id', ctx.businessId)
      .eq('channel_type', 'whatsapp')
      .order('created_at', { ascending: false })
      .limit(1);

    let maskedToken = '••••••••';
    if (row.access_token_encrypted) {
      try {
        const plain = TokenCrypto.decrypt(row.access_token_encrypted);
        maskedToken = TokenCrypto.mask(plain);
      } catch {
        maskedToken = 'Cifrado (requiere reconexión)';
      }
    }

    const cfg = (row.config as Record<string, any>) || {};

    return {
      success: true,
      suggestedVerifyToken,
      connection: {
        id: row.id,
        businessId: row.business_id,
        channelAccountId: row.channel_account_id,
        wabaId: row.waba_id || '',
        phoneNumber: row.phone_number || '',
        webhookVerifyToken: row.webhook_verify_token || suggestedVerifyToken,
        isActive: Boolean(row.is_active),
        onboardingStatus: row.onboarding_status || 'pending',
        billingType: row.billing_type || 'client_direct_meta',
        coexistenceEnabled: Boolean(cfg.coexistence_enabled ?? true),
        verifiedName: cfg.verified_name || undefined,
        maskedToken,
        connectedAt: row.connected_at,
        recentWebhookEventsCount: count ?? 0,
        lastWebhookAt: recentEvents?.[0]?.created_at || null,
      },
    };
  } catch (err: unknown) {
    return {
      success: false,
      connection: null,
      suggestedVerifyToken: 'agz_verify_token',
      error: err instanceof Error ? err.message : 'Error consultando canal WhatsApp',
    };
  }
}

export async function saveChannelConnectionAction(input: {
  phoneNumberId: string;
  wabaId: string;
  phoneNumber: string;
  accessToken?: string;
  webhookVerifyToken: string;
  coexistenceEnabled: boolean;
  billingType?: 'client_direct_meta' | 'agency_managed';
}): Promise<{
  success: boolean;
  verifiedName?: string;
  warning?: string;
  error?: string;
}> {
  try {
    const ctx = await requireTenantContext();
    const admin = createAdminClient();

    const phoneNumberId = input.phoneNumberId.trim();
    const wabaId = input.wabaId.trim();
    const phoneNumber = input.phoneNumber.trim();
    const verifyToken = input.webhookVerifyToken.trim();

    if (!phoneNumberId || !wabaId) {
      return {
        success: false,
        error: 'El Phone Number ID y el WABA ID de Meta son obligatorios.',
      };
    }

    // Check existing row in case owner is updating metadata without re-entering token
    const { data: existing } = await admin
      .from('channel_connections')
      .select('id, access_token_encrypted, config')
      .eq('business_id', ctx.businessId)
      .eq('channel_type', 'whatsapp')
      .limit(1)
      .maybeSingle();

    let encryptedToken = existing?.access_token_encrypted || null;
    let plainTokenToVerify = input.accessToken?.trim() || '';

    if (plainTokenToVerify) {
      encryptedToken = TokenCrypto.encrypt(plainTokenToVerify);
    } else if (encryptedToken) {
      try {
        plainTokenToVerify = TokenCrypto.decrypt(encryptedToken);
      } catch {
        plainTokenToVerify = '';
      }
    }

    if (!encryptedToken) {
      return {
        success: false,
        error: 'Debes ingresar el System User Access Token permanente de Meta Business.',
      };
    }

    // Attempt live verification against Meta Graph API v21.0
    let verifiedName: string | undefined;
    let warning: string | undefined;

    if (plainTokenToVerify) {
      try {
        const waClient = new WhatsAppClient();
        const profile = await waClient.verifyPhoneNumberConnection(
          phoneNumberId,
          plainTokenToVerify
        );
        verifiedName = profile.verified_name;
      } catch (verifyErr: any) {
        warning = `Credenciales guardadas cifradas, pero Meta Graph API respondió: ${
          verifyErr?.message || 'No verificable en este momento'
        }`;
      }
    }

    const nowIso = new Date().toISOString();
    const payload = {
      business_id: ctx.businessId,
      channel_type: 'whatsapp',
      channel_account_id: phoneNumberId,
      waba_id: wabaId,
      phone_number: phoneNumber,
      access_token_encrypted: encryptedToken,
      webhook_verify_token: verifyToken,
      is_active: true,
      onboarding_status: verifiedName ? 'verified' : 'connected',
      billing_type: input.billingType || 'client_direct_meta',
      connected_at: nowIso,
      updated_at: nowIso,
      config: {
        ...(existing?.config || {}),
        coexistence_enabled: input.coexistenceEnabled,
        ...(verifiedName ? { verified_name: verifiedName } : {}),
      },
    };

    if (existing?.id) {
      const { error: updErr } = await admin
        .from('channel_connections')
        .update(payload)
        .eq('id', existing.id)
        .eq('business_id', ctx.businessId);
      if (updErr) return { success: false, error: updErr.message };
    } else {
      const { error: insErr } = await admin.from('channel_connections').insert(payload);
      if (insErr) return { success: false, error: insErr.message };
    }

    await admin.from('audit_logs').insert({
      business_id: ctx.businessId,
      user_id: ctx.userId,
      action: 'WHATSAPP_CHANNEL_CONFIGURED',
      resource_type: 'channel_connection',
      resource_id: phoneNumberId,
      changes: {
        waba_id: wabaId,
        coexistence_enabled: input.coexistenceEnabled,
        verified_name: verifiedName || null,
      },
    });

    revalidatePath('/business/channels');
    revalidatePath('/business/dashboard');
    revalidatePath('/business', 'layout');
    revalidatePath(`/menu/${ctx.businessSlug}`);

    return {
      success: true,
      verifiedName,
      warning,
    };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Error guardando conexión de WhatsApp',
    };
  }
}

export async function testChannelConnectionAction(): Promise<{
  success: boolean;
  verifiedName?: string;
  displayPhone?: string;
  qualityRating?: string;
  error?: string;
}> {
  try {
    const ctx = await requireTenantContext();
    const admin = createAdminClient();

    const { data: conn } = await admin
      .from('channel_connections')
      .select('channel_account_id, access_token_encrypted')
      .eq('business_id', ctx.businessId)
      .eq('channel_type', 'whatsapp')
      .eq('is_active', true)
      .maybeSingle();

    if (!conn?.channel_account_id || !conn.access_token_encrypted) {
      return {
        success: false,
        error: 'No hay una conexión activa de WhatsApp configurada para este negocio.',
      };
    }

    const token = TokenCrypto.decrypt(conn.access_token_encrypted);
    const waClient = new WhatsAppClient();
    const profile = await waClient.verifyPhoneNumberConnection(conn.channel_account_id, token);

    return {
      success: true,
      verifiedName: profile.verified_name || 'Verificado en Meta',
      displayPhone: profile.display_phone_number || '',
      qualityRating: profile.quality_rating || 'GREEN',
    };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Fallo en la prueba contra Meta Graph API',
    };
  }
}

export async function disconnectChannelAction(): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const ctx = await requireTenantContext();
    const admin = createAdminClient();

    const { error } = await admin
      .from('channel_connections')
      .update({
        is_active: false,
        onboarding_status: 'disconnected',
        updated_at: new Date().toISOString(),
      })
      .eq('business_id', ctx.businessId)
      .eq('channel_type', 'whatsapp');

    if (error) return { success: false, error: error.message };

    revalidatePath('/business/channels');
    revalidatePath('/business/dashboard');
    revalidatePath('/business', 'layout');
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Error desconectando canal',
    };
  }
}
