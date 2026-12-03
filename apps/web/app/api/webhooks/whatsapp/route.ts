import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '../../../../lib/supabase/admin';
import { executeAgentTurn, estimateTurnCostUsd } from '../../../../lib/ai/execute-agent-turn';
import {
  WhatsAppClient,
  WhatsAppSignatureValidator,
  type WhatsAppWebhookPayload,
  type WhatsAppIncomingMessage,
  type WhatsAppMessageEcho,
} from '@platform/channels';
import {
  TokenCrypto,
  SlidingWindowRateLimiter,
  type ContentType,
  type Customer,
  type Message,
} from '@platform/core';
import type { MediaPart } from '@platform/ai';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const senderRateLimiter = new SlidingWindowRateLimiter();

const MESSAGE_BURST_DEBOUNCE_MS = 1400;

function extractIncomingTextAndType(msg: WhatsAppIncomingMessage): {
  text: string;
  contentType: ContentType;
} {
  if (msg.type === 'text' && msg.text?.body) {
    return { text: msg.text.body.trim(), contentType: 'text' };
  }
  if (msg.type === 'interactive' && msg.interactive) {
    const title =
      msg.interactive.button_reply?.title ||
      msg.interactive.list_reply?.title ||
      '[Respuesta interactiva]';
    return { text: title.trim(), contentType: 'interactive' };
  }
  if (msg.type === 'button' && msg.button?.text) {
    return { text: msg.button.text.trim(), contentType: 'interactive' };
  }
  if (msg.type === 'audio' && msg.audio?.id) {
    return { text: '', contentType: 'audio' };
  }
  if (msg.type === 'image' && msg.image?.id) {
    return { text: msg.image.caption?.trim() || '', contentType: 'image' };
  }
  if (msg.type === 'document' && msg.document?.id) {
    return {
      text: msg.document.caption?.trim() || `[Documento adjunto: ${msg.document.filename || 'PDF'}]`,
      contentType: 'document',
    };
  }
  return { text: `[Mensaje tipo ${msg.type}]`, contentType: 'text' };
}

// ============================================================================
// GET: META CLOUD API WEBHOOK VERIFICATION HANDSHAKE
// ============================================================================

export async function GET(request: NextRequest): Promise<NextResponse> {
  const searchParams = request.nextUrl.searchParams;
  const mode = searchParams.get('hub.mode');
  const token = searchParams.get('hub.verify_token');
  const challenge = searchParams.get('hub.challenge');

  if (mode !== 'subscribe' || !token || !challenge) {
    return NextResponse.json(
      { error: 'Parámetros de verificación de Meta incompletos.' },
      { status: 400 }
    );
  }

  const globalVerifyToken =
    process.env.META_WEBHOOK_VERIFY_TOKEN || process.env.WHATSAPP_VERIFY_TOKEN;

  if (globalVerifyToken && token === globalVerifyToken) {
    return new NextResponse(challenge, {
      status: 200,
      headers: { 'Content-Type': 'text/plain' },
    });
  }

  // Also check per-tenant webhook_verify_token in `channel_connections`
  try {
    const supabase = createAdminClient();
    const { data: match } = await supabase
      .from('channel_connections')
      .select('id')
      .eq('channel_type', 'whatsapp')
      .eq('is_active', true)
      .eq('webhook_verify_token', token)
      .limit(1)
      .maybeSingle();

    if (match?.id) {
      return new NextResponse(challenge, {
        status: 200,
        headers: { 'Content-Type': 'text/plain' },
      });
    }
  } catch {
    // Fall through to 403
  }

  return NextResponse.json(
    { error: 'Token de verificación de WhatsApp inválido.' },
    { status: 403 }
  );
}

// ============================================================================
// POST: PRODUCTION WHATSAPP CLOUD API WEBHOOK (COEXISTENCE + MULTIMODAL + AI)
// ============================================================================

export async function POST(request: NextRequest): Promise<NextResponse> {
  let rawBody = '';
  try {
    rawBody = await request.text();
  } catch {
    return NextResponse.json({ error: 'Cuerpo de solicitud inválido' }, { status: 400 });
  }

  // 1. Fail-closed HMAC SHA-256 verification
  const appSecret = process.env.META_APP_SECRET || process.env.WHATSAPP_APP_SECRET;
  const signatureHeader = request.headers.get('x-hub-signature-256');
  const allowUnsignedDev =
    process.env.NODE_ENV !== 'production' &&
    process.env.ALLOW_UNSIGNED_WEBHOOKS_DEV === 'true';

  if (!allowUnsignedDev) {
    if (!appSecret) {
      console.error('[WhatsApp Webhook] Missing META_APP_SECRET / WHATSAPP_APP_SECRET');
      return NextResponse.json(
        { error: 'Secreto criptográfico de webhook no configurado en el servidor.' },
        { status: 500 }
      );
    }

    const validSig = WhatsAppSignatureValidator.validateSignature(
      rawBody,
      signatureHeader,
      appSecret
    );
    if (!validSig) {
      return NextResponse.json(
        { error: 'Firma X-Hub-Signature-256 inválida.' },
        { status: 401 }
      );
    }
  }

  let payload: WhatsAppWebhookPayload;
  try {
    payload = JSON.parse(rawBody) as WhatsAppWebhookPayload;
  } catch {
    return NextResponse.json({ error: 'JSON malformado' }, { status: 400 });
  }

  let supabase;
  try {
    supabase = createAdminClient();
  } catch (err: any) {
    console.error('[WhatsApp Webhook] Admin Supabase client unavailable:', err?.message);
    return NextResponse.json({ status: 'error_supabase_config' }, { status: 500 });
  }

  const whatsappClient = new WhatsAppClient();
  const resultsSummary: Array<Record<string, unknown>> = [];

  try {
    for (const entry of payload.entry || []) {
      for (const change of entry.changes || []) {
        const value = change?.value;
        const phoneNumberId = value?.metadata?.phone_number_id;
        if (!value || !phoneNumberId) continue;

        // Resolve active channel connection in `public.channel_connections`
        const { data: connection } = await supabase
          .from('channel_connections')
          .select(
            'id, business_id, channel_account_id, waba_id, access_token_encrypted, is_active'
          )
          .eq('channel_type', 'whatsapp')
          .eq('channel_account_id', phoneNumberId)
          .eq('is_active', true)
          .maybeSingle();

        if (!connection) {
          resultsSummary.push({ status: 'unregistered_channel_ack', phoneNumberId });
          continue;
        }

        const businessId = connection.business_id as string;
        const accessToken = connection.access_token_encrypted
          ? TokenCrypto.decrypt(connection.access_token_encrypted)
          : process.env.WHATSAPP_ACCESS_TOKEN || '';

        // Resolve active agent for this tenant
        const { data: agentRow } = await supabase
          .from('agents')
          .select('id')
          .eq('business_id', businessId)
          .order('created_at', { ascending: true })
          .limit(1)
          .maybeSingle();

        if (!agentRow?.id) {
          resultsSummary.push({ status: 'no_agent_configured_ack', businessId });
          continue;
        }

        // ------------------------------------------------------------------
        // A. META COEXISTENCE (`smb_message_echoes`) — Human replied on phone
        // ------------------------------------------------------------------
        if (
          (change.field === 'smb_message_echoes' || Array.isArray(value.message_echoes)) &&
          value.message_echoes &&
          value.message_echoes.length > 0
        ) {
          for (const echo of value.message_echoes as WhatsAppMessageEcho[]) {
            await handleCoexistenceEcho({
              supabase,
              businessId,
              agentId: agentRow.id,
              echo,
            });
            resultsSummary.push({ status: 'coexistence_echo_muted_ai', wamid: echo.id });
          }
          continue;
        }

        // ------------------------------------------------------------------
        // B. INCOMING CUSTOMER MESSAGES
        // ------------------------------------------------------------------
        const messages = value.messages || [];
        if (messages.length === 0) {
          resultsSummary.push({ status: 'status_update_ack' });
          continue;
        }

        for (const incomingMessage of messages) {
          const wamid = incomingMessage.id;
          const customerPhone = incomingMessage.from;
          const contactProfile = (value.contacts || []).find(c => c.wa_id === customerPhone);
          const customerName =
            contactProfile?.profile?.name || `Cliente ${customerPhone.slice(-4)}`;

          // 1. Atomic webhook_events idempotency lock
          const { error: webhookLockErr } = await supabase.from('webhook_events').insert({
            channel_type: 'whatsapp',
            external_message_id: wamid,
            business_id: businessId,
            status: 'processing',
            raw_payload: incomingMessage as unknown as Record<string, unknown>,
          });

          if (webhookLockErr?.code === '23505') {
            resultsSummary.push({ status: 'duplicate_wamid_ignored', wamid });
            continue;
          }

          // 2. Per-sender sliding window rate limit (acknowledge 200 to Meta)
          const rateCheck = senderRateLimiter.checkWhatsAppSenderLimit(customerPhone);
          if (!rateCheck.allowed) {
            await supabase.from('audit_logs').insert({
              business_id: businessId,
              action: 'WHATSAPP_RATE_LIMIT_EXCEEDED',
              resource_type: 'customer_phone',
              resource_id: customerPhone,
              changes: { resetInMs: rateCheck.resetInMs },
            });
            resultsSummary.push({ status: 'rate_limited_ack', customerPhone });
            continue;
          }

          // 3. Upsert Customer in `public.customers`
          const nowIso = new Date().toISOString();
          const { data: existingCustomer } = await supabase
            .from('customers')
            .select('*')
            .eq('business_id', businessId)
            .eq('channel_type', 'whatsapp')
            .eq('external_id', customerPhone)
            .maybeSingle();

          let customerRecord: Customer;
          if (existingCustomer) {
            const { data: updatedCust } = await supabase
              .from('customers')
              .update({
                last_seen_at: nowIso,
                ...(contactProfile?.profile?.name
                  ? { display_name: contactProfile.profile.name }
                  : {}),
              })
              .eq('id', existingCustomer.id)
              .select('*')
              .single();
            customerRecord = (updatedCust || existingCustomer) as Customer;
          } else {
            const { data: createdCust, error: createCustErr } = await supabase
              .from('customers')
              .insert({
                business_id: businessId,
                external_id: customerPhone,
                channel_type: 'whatsapp',
                display_name: customerName,
                phone: customerPhone,
                first_seen_at: nowIso,
                last_seen_at: nowIso,
              })
              .select('*')
              .single();

            if (createCustErr || !createdCust) {
              resultsSummary.push({ status: 'customer_upsert_failed', wamid });
              continue;
            }
            customerRecord = createdCust as Customer;
          }

          // 4. Resolve or create open Conversation in `public.conversations`
          const { data: openConv } = await supabase
            .from('conversations')
            .select('id, status, metadata')
            .eq('business_id', businessId)
            .eq('customer_id', customerRecord.id)
            .eq('channel_type', 'whatsapp')
            .neq('status', 'closed')
            .order('last_message_at', { ascending: false })
            .limit(1)
            .maybeSingle();

          let conversation = openConv;
          if (!conversation) {
            const { data: createdConv } = await supabase
              .from('conversations')
              .insert({
                business_id: businessId,
                agent_id: agentRow.id,
                customer_id: customerRecord.id,
                channel_type: 'whatsapp',
                status: 'active',
                started_at: nowIso,
                last_message_at: nowIso,
              })
              .select('id, status, metadata')
              .single();
            conversation = createdConv;
          } else {
            await supabase
              .from('conversations')
              .update({ last_message_at: nowIso })
              .eq('id', conversation.id);
          }

          if (!conversation) {
            resultsSummary.push({ status: 'conversation_failed', wamid });
            continue;
          }

          // 5. Extract text + download optional multimodal media (voice note / image / PDF)
          const { text: extractedText, contentType } =
            extractIncomingTextAndType(incomingMessage);
          const mediaParts: MediaPart[] = [];

          if (accessToken) {
            const mediaId =
              incomingMessage.audio?.id ||
              incomingMessage.image?.id ||
              incomingMessage.document?.id;

            if (mediaId) {
              try {
                const downloaded = await whatsappClient.downloadMedia(mediaId, accessToken);
                if (incomingMessage.type === 'audio') {
                  mediaParts.push({
                    type: 'audio',
                    data: downloaded.base64,
                    mimeType: downloaded.mimeType.startsWith('audio/')
                      ? downloaded.mimeType
                      : 'audio/ogg',
                  });
                } else if (incomingMessage.type === 'image') {
                  mediaParts.push({
                    type: 'image',
                    data: downloaded.base64,
                    mimeType: downloaded.mimeType.startsWith('image/')
                      ? downloaded.mimeType
                      : 'image/jpeg',
                  });
                } else if (
                  incomingMessage.type === 'document' &&
                  downloaded.mimeType === 'application/pdf'
                ) {
                  mediaParts.push({
                    type: 'document',
                    data: downloaded.base64,
                    mimeType: 'application/pdf',
                  });
                }
              } catch (mediaErr: any) {
                console.warn('[WhatsApp Webhook] Media download warning:', mediaErr?.message);
              }
            }
          }

          const storedUserContent =
            extractedText ||
            (contentType === 'audio'
              ? '🎤 [Nota de voz de WhatsApp]'
              : contentType === 'image'
                ? '📷 [Imagen recibida en WhatsApp]'
                : '📎 [Archivo adjunto]');

          // 6. Insert incoming user message in `public.messages`
          const { data: insertedMsg, error: msgInsertErr } = await supabase
            .from('messages')
            .insert({
              business_id: businessId,
              conversation_id: conversation.id,
              role: 'user',
              content_type: contentType,
              content: storedUserContent,
              external_message_id: wamid,
              channel_metadata: {
                wa_id: customerPhone,
                phone_number_id: phoneNumberId,
                waba_id: connection.waba_id,
                msg_type: incomingMessage.type,
              },
              created_at: nowIso,
            })
            .select('id, created_at')
            .maybeSingle();

          if (msgInsertErr?.code === '23505') {
            resultsSummary.push({ status: 'duplicate_message_ignored', wamid });
            continue;
          }

          // Mark as read on WhatsApp asynchronously
          if (accessToken) {
            void whatsappClient.markAsRead(phoneNumberId, wamid, accessToken);
          }

          // 7. Strict Pre-Inference Human Handoff Guard (`waiting_for_human` or `human_active`)
          if (conversation.status !== 'active') {
            await supabase
              .from('webhook_events')
              .update({ status: 'processed', processed_at: new Date().toISOString() })
              .eq('channel_type', 'whatsapp')
              .eq('external_message_id', wamid);

            resultsSummary.push({
              status: 'silenced_human_active',
              conversationId: conversation.id,
            });
            continue;
          }

          // 8. Coordinated Burst Debouncing (group consecutive WhatsApp bubbles)
          const currentMsgTime = insertedMsg?.created_at || nowIso;
          await new Promise(resolve => setTimeout(resolve, MESSAGE_BURST_DEBOUNCE_MS));

          const { data: newerMessages } = await supabase
            .from('messages')
            .select('id')
            .eq('conversation_id', conversation.id)
            .eq('role', 'user')
            .gt('created_at', currentMsgTime)
            .limit(1);

          if (newerMessages && newerMessages.length > 0) {
            await supabase
              .from('webhook_events')
              .update({ status: 'processed', processed_at: new Date().toISOString() })
              .eq('channel_type', 'whatsapp')
              .eq('external_message_id', wamid);

            resultsSummary.push({ status: 'coalesced_into_newer_burst', wamid });
            continue;
          }

          // 9. Check Trial Expiration & Monthly Token Quota
          const { data: bizQuota } = await supabase
            .from('businesses')
            .select('plan_tier, trial_ends_at, monthly_token_limit')
            .eq('id', businessId)
            .maybeSingle();

          if (
            bizQuota?.plan_tier === 'trial' &&
            bizQuota.trial_ends_at &&
            new Date(bizQuota.trial_ends_at).getTime() < Date.now()
          ) {
            await supabase
              .from('conversations')
              .update({
                status: 'waiting_for_human',
                metadata: {
                  ...(conversation.metadata || {}),
                  handoff_reason: 'Periodo de prueba vencido',
                },
              })
              .eq('id', conversation.id);

            resultsSummary.push({ status: 'trial_expired_routed_to_human', businessId });
            continue;
          }

          const startOfMonth = new Date();
          startOfMonth.setUTCDate(1);
          startOfMonth.setUTCHours(0, 0, 0, 0);

          const { data: monthlyUsageRows } = await supabase
            .from('ai_usage_logs')
            .select('input_tokens, output_tokens')
            .eq('business_id', businessId)
            .gte('created_at', startOfMonth.toISOString());

          const tokensUsedThisMonth = (monthlyUsageRows || []).reduce(
            (acc, r) => acc + (r.input_tokens || 0) + (r.output_tokens || 0),
            0
          );

          if (
            bizQuota?.monthly_token_limit &&
            tokensUsedThisMonth >= Number(bizQuota.monthly_token_limit)
          ) {
            await supabase
              .from('conversations')
              .update({
                status: 'waiting_for_human',
                metadata: {
                  ...(conversation.metadata || {}),
                  handoff_reason: 'Cuota mensual de tokens alcanzada',
                },
              })
              .eq('id', conversation.id);

            resultsSummary.push({ status: 'token_quota_exceeded_routed_to_human', businessId });
            continue;
          }

          // 10. Load recent conversation history (excluding the message(s) we are answering right now)
          const { data: historyRows } = await supabase
            .from('messages')
            .select('*')
            .eq('conversation_id', conversation.id)
            .order('created_at', { ascending: false })
            .limit(20);

          const orderedMessages = ((historyRows || []) as Message[]).reverse();
          // Exclude the very last user message because AIOrchestrator appends incomingUserText + media
          const priorHistory =
            orderedMessages.length > 0 && orderedMessages[orderedMessages.length - 1]?.id === insertedMsg?.id
              ? orderedMessages.slice(0, -1)
              : orderedMessages;

          // 11. Run Real Agentic Turn (Gemini 4 Hydrogen + ToolExecutor + Hybrid RAG)
          const turnResult = await executeAgentTurn({
            db: supabase,
            businessId,
            conversationId: conversation.id,
            incomingText: extractedText,
            incomingMedia: mediaParts.length > 0 ? mediaParts : undefined,
            history: priorHistory,
            customer: customerRecord,
            persistObservability: false, // We persist right after inserting assistant message so message_id is linked!
          });

          // 12. Post-Inference Guard: abort if a human operator took over (`human_active`) mid-inference
          const { data: postConvState } = await supabase
            .from('conversations')
            .select('status')
            .eq('id', conversation.id)
            .maybeSingle();

          if (postConvState?.status === 'human_active') {
            resultsSummary.push({
              status: 'aborted_post_inference_human_active',
              conversationId: conversation.id,
            });
            continue;
          }

          // 13. Persist Assistant Reply + AI Usage Log + Tool Execution Logs
          const { data: savedAssistantMsg } = await supabase
            .from('messages')
            .insert({
              business_id: businessId,
              conversation_id: conversation.id,
              role: 'assistant',
              content_type: 'text',
              content: turnResult.text,
              tool_calls:
                turnResult.toolCallsExecuted.length > 0
                  ? turnResult.toolCallsExecuted.map(tc => ({
                      id: tc.callId || tc.name,
                      name: tc.name,
                      arguments: tc.args,
                    }))
                  : null,
              tool_results:
                turnResult.toolCallsExecuted.length > 0
                  ? turnResult.toolCallsExecuted.map(tc => ({
                      tool_call_id: tc.callId || tc.name,
                      name: tc.name,
                      result: tc.result,
                    }))
                  : null,
              input_tokens: turnResult.usage.inputTokens,
              output_tokens:
                turnResult.usage.outputTokens + (turnResult.usage.thoughtTokens ?? 0),
              model_used: turnResult.modelUsed,
            })
            .select('id')
            .maybeSingle();

          await supabase
            .from('conversations')
            .update({ last_message_at: new Date().toISOString() })
            .eq('id', conversation.id);

          const costUsd = estimateTurnCostUsd(
            turnResult.modelUsed,
            turnResult.usage.inputTokens,
            turnResult.usage.outputTokens,
            turnResult.usage.thoughtTokens ?? 0,
            turnResult.usage.cachedTokens ?? 0
          );

          await supabase.from('ai_usage_logs').insert({
            business_id: businessId,
            conversation_id: conversation.id,
            message_id: savedAssistantMsg?.id || null,
            provider: 'gemini',
            model: turnResult.modelUsed,
            input_tokens: turnResult.usage.inputTokens,
            output_tokens:
              turnResult.usage.outputTokens + (turnResult.usage.thoughtTokens ?? 0),
            estimated_cost_usd: costUsd,
            tool_calls_count: turnResult.toolCallsExecuted.length,
            latency_ms: turnResult.latencyMs,
          });

          if (turnResult.toolCallsExecuted.length > 0) {
            await supabase.from('tool_execution_logs').insert(
              turnResult.toolCallsExecuted.map(tc => ({
                business_id: businessId,
                conversation_id: conversation.id,
                message_id: savedAssistantMsg?.id || null,
                tool_name: tc.name,
                input_params: tc.args || {},
                result_success: !tc.isError,
                result_data: tc.result || {},
                execution_time_ms: tc.durationMs,
                error_message: tc.isError ? String(tc.result?.error || 'Tool error') : null,
              }))
            );
          }

          if (turnResult.blockedByGuard) {
            await supabase.from('audit_logs').insert({
              business_id: businessId,
              action: 'PROMPT_INJECTION_BLOCKED',
              resource_type: 'conversation',
              resource_id: conversation.id,
              changes: { reason: turnResult.guardReason },
            });
          }

          // 14. Dispatch reply to WhatsApp Cloud API
          if (accessToken && turnResult.text) {
            await whatsappClient.sendTextMessage(
              phoneNumberId,
              customerPhone,
              turnResult.text,
              accessToken
            );
          }

          await supabase
            .from('webhook_events')
            .update({ status: 'processed', processed_at: new Date().toISOString() })
            .eq('channel_type', 'whatsapp')
            .eq('external_message_id', wamid);

          resultsSummary.push({
            status: 'dispatched_ai_reply',
            wamid,
            conversationId: conversation.id,
            modelUsed: turnResult.modelUsed,
            toolsExecuted: turnResult.toolCallsExecuted.map(t => t.name),
          });
        }
      }
    }

    return NextResponse.json({ status: 'ok', events: resultsSummary }, { status: 200 });
  } catch (error: any) {
    console.error('[WhatsApp Webhook] Handled processing error:', error);
    // Return 200 OK to Meta on application runtime errors to prevent retry storms
    return NextResponse.json(
      { status: 'handled_error_ack', detail: error?.message || 'Internal webhook error' },
      { status: 200 }
    );
  }
}

async function handleCoexistenceEcho(params: {
  supabase: ReturnType<typeof createAdminClient>;
  businessId: string;
  agentId: string;
  echo: WhatsAppMessageEcho;
}): Promise<void> {
  const { supabase, businessId, agentId, echo } = params;
  const customerPhone = echo.to;
  if (!customerPhone) return;

  const nowIso = new Date().toISOString();

  const { data: existingCustomer } = await supabase
    .from('customers')
    .select('id')
    .eq('business_id', businessId)
    .eq('channel_type', 'whatsapp')
    .eq('external_id', customerPhone)
    .maybeSingle();

  let customerId = existingCustomer?.id;
  if (!customerId) {
    const { data: created } = await supabase
      .from('customers')
      .insert({
        business_id: businessId,
        external_id: customerPhone,
        channel_type: 'whatsapp',
        display_name: `Cliente ${customerPhone.slice(-4)}`,
        phone: customerPhone,
        first_seen_at: nowIso,
        last_seen_at: nowIso,
      })
      .select('id')
      .single();
    customerId = created?.id;
  }

  if (!customerId) return;

  const { data: openConv } = await supabase
    .from('conversations')
    .select('id, metadata')
    .eq('business_id', businessId)
    .eq('customer_id', customerId)
    .eq('channel_type', 'whatsapp')
    .neq('status', 'closed')
    .order('last_message_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  let conversationId = openConv?.id;
  if (!conversationId) {
    const { data: createdConv } = await supabase
      .from('conversations')
      .insert({
        business_id: businessId,
        agent_id: agentId,
        customer_id: customerId,
        channel_type: 'whatsapp',
        status: 'human_active',
        metadata: { coexistence_source: 'whatsapp_business_app', muted_at: nowIso },
        started_at: nowIso,
        last_message_at: nowIso,
      })
      .select('id')
      .single();
    conversationId = createdConv?.id;
  } else {
    await supabase
      .from('conversations')
      .update({
        status: 'human_active',
        last_message_at: nowIso,
        metadata: {
          ...(openConv?.metadata || {}),
          coexistence_source: 'whatsapp_business_app',
          muted_at: nowIso,
        },
      })
      .eq('id', conversationId);
  }

  if (!conversationId) return;

  const echoContent =
    echo.text?.body?.trim() || `[Respuesta desde WhatsApp Business App (${echo.type})]`;

  await supabase.from('messages').insert({
    business_id: businessId,
    conversation_id: conversationId,
    role: 'human_agent',
    content_type: 'text',
    content: echoContent,
    external_message_id: echo.id,
    channel_metadata: { source: 'smb_message_echoes' },
    created_at: nowIso,
  });
}
