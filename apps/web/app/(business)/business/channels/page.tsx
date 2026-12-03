'use client';

import * as React from 'react';
import {
  Smartphone,
  ShieldCheck,
  Copy,
  Check,
  CheckCircle2,
  AlertCircle,
  Activity,
  Unplug,
  Save,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { StatusPill } from '@/components/ui/status-pill';
import {
  getChannelConnectionAction,
  saveChannelConnectionAction,
  testChannelConnectionAction,
  disconnectChannelAction,
  type SafeChannelConnection,
} from '@/lib/actions/channel.actions';

export default function BusinessChannelsPage() {
  const [connection, setConnection] = React.useState<SafeChannelConnection | null>(
    null
  );
  const [loading, setLoading] = React.useState(true);
  const [webhookUrl, setWebhookUrl] = React.useState('/api/webhooks/whatsapp');

  // Form fields
  const [phoneNumberId, setPhoneNumberId] = React.useState('');
  const [wabaId, setWabaId] = React.useState('');
  const [phoneNumber, setPhoneNumber] = React.useState('');
  const [accessToken, setAccessToken] = React.useState('');
  const [verifyToken, setVerifyToken] = React.useState('');
  const [coexistenceEnabled, setCoexistenceEnabled] = React.useState(true);

  const [saving, setSaving] = React.useState(false);
  const [testing, setTesting] = React.useState(false);
  const [copiedField, setCopiedField] = React.useState<string | null>(null);
  const [feedback, setFeedback] = React.useState<{
    type: 'success' | 'warning' | 'error';
    message: string;
  } | null>(null);

  React.useEffect(() => {
    if (typeof window !== 'undefined') {
      setWebhookUrl(`${window.location.origin}/api/webhooks/whatsapp`);
    }
  }, []);

  const loadConnection = React.useCallback(async () => {
    setLoading(true);
    const res = await getChannelConnectionAction();
    if (res.success) {
      setConnection(res.connection);
      if (res.connection) {
        setPhoneNumberId(res.connection.channelAccountId);
        setWabaId(res.connection.wabaId);
        setPhoneNumber(res.connection.phoneNumber);
        setVerifyToken(res.connection.webhookVerifyToken);
        setCoexistenceEnabled(res.connection.coexistenceEnabled);
      } else {
        setVerifyToken(res.suggestedVerifyToken);
      }
    }
    setLoading(false);
  }, []);

  React.useEffect(() => {
    void loadConnection();
  }, [loadConnection]);

  const handleCopy = async (key: string, value: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(value);
      setCopiedField(key);
      setTimeout(() => setCopiedField(null), 1800);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);

    const res = await saveChannelConnectionAction({
      phoneNumberId,
      wabaId,
      phoneNumber,
      accessToken: accessToken.trim() || undefined,
      webhookVerifyToken: verifyToken,
      coexistenceEnabled,
    });

    if (res.success) {
      setAccessToken('');
      await loadConnection();
      setFeedback({
        type: res.warning ? 'warning' : 'success',
        message: res.warning
          ? res.warning
          : `Línea WhatsApp conectada y cifrada con AES-256-GCM${
              res.verifiedName ? ` (${res.verifiedName})` : ''
            }.`,
      });
    } else {
      setFeedback({
        type: 'error',
        message: res.error || 'No fue posible guardar la configuración.',
      });
    }
    setSaving(false);
  };

  const handleLiveTest = async () => {
    setTesting(true);
    setFeedback(null);
    const res = await testChannelConnectionAction();
    if (res.success) {
      setFeedback({
        type: 'success',
        message: `Conexión verificada con Meta Graph API · Nombre: ${res.verifiedName} · Número: ${res.displayPhone} · Calidad: ${res.qualityRating}`,
      });
    } else {
      setFeedback({
        type: 'error',
        message: res.error || 'Falló la verificación contra Meta Graph API.',
      });
    }
    setTesting(false);
  };

  const handleDisconnect = async () => {
    const res = await disconnectChannelAction();
    if (res.success) {
      await loadConnection();
      setFeedback({
        type: 'warning',
        message: 'Canal desactivado. El webhook dejará de despachar respuestas para este negocio.',
      });
    }
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto p-6 space-y-4 animate-pulse">
        <div className="h-8 w-64 bg-[#E8E6DF] rounded" />
        <div className="h-72 bg-white border border-[#E8E6DF] rounded-xl" />
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#141413]">
            Canales WhatsApp Cloud API
          </h1>
          <p className="text-xs text-[#575653] mt-0.5">
            Conexión oficial directa con Meta (cero riesgo de baneo), soporte multimodal y Coexistencia con WhatsApp Business App.
          </p>
        </div>

        <StatusPill
          status={connection?.isActive ? 'ai_active' : 'human_handoff'}
          label={connection?.isActive ? 'Línea conectada' : 'Sin conectar'}
          pulse={Boolean(connection?.isActive)}
          size="md"
        />
      </div>

      {feedback && (
        <div
          className={[
            'rounded-lg border px-4 py-3 text-xs flex items-start gap-2.5',
            feedback.type === 'success'
              ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
              : feedback.type === 'warning'
                ? 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]'
                : 'bg-red-50 border-red-200 text-red-800',
          ].join(' ')}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Webhook Endpoints Card */}
      <section className="rounded-xl border border-[#E8E6DF] bg-white p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-[#141413]">
              1. Configuración de Webhook en Meta Developers
            </h2>
            <p className="text-xs text-[#575653] mt-0.5">
              Suscríbete a los campos <code className="font-mono">messages</code> y{' '}
              <code className="font-mono">smb_message_echoes</code> (para Coexistencia con tu celular).
            </p>
          </div>
          {connection && (
            <span className="text-[11px] font-mono metric-mono text-[#575653] bg-[#F3F1EC] px-2.5 py-1 rounded-md">
              {connection.recentWebhookEventsCount} eventos recibidos
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-[#575653]">
              Callback URL
            </label>
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                readOnly
                value={webhookUrl}
                className="flex-1 h-8 px-2.5 text-xs font-mono bg-[#FAF8F5] border border-[#E8E6DF] rounded-md text-[#141413]"
              />
              <Button
                variant="outline"
                size="xs"
                onClick={() => handleCopy('url', webhookUrl)}
              >
                {copiedField === 'url' ? (
                  <Check className="w-3.5 h-3.5 text-[#10B981]" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </Button>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-medium text-[#575653]">
              Verify Token
            </label>
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={verifyToken}
                onChange={e => setVerifyToken(e.target.value)}
                className="flex-1 h-8 px-2.5 text-xs font-mono bg-[#FAF8F5] border border-[#D5D2C8] rounded-md text-[#141413]"
              />
              <Button
                variant="outline"
                size="xs"
                onClick={() => handleCopy('token', verifyToken)}
              >
                {copiedField === 'token' ? (
                  <Check className="w-3.5 h-3.5 text-[#10B981]" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Credentials Form */}
      <form
        onSubmit={handleSave}
        className="rounded-xl border border-[#E8E6DF] bg-white p-5 space-y-5"
      >
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[#141413]">
              2. Credenciales oficiales de WhatsApp Business (WABA)
            </h2>
            <p className="text-xs text-[#575653] mt-0.5">
              Tu Access Token se cifra en servidor con AES-256-GCM antes de almacenarse en Supabase.
            </p>
          </div>
          <span className="inline-flex items-center gap-1 text-[11px] text-[#065F46] bg-[#ECFDF5] border border-[#A7F3D0] px-2 py-0.5 rounded-md">
            <ShieldCheck className="w-3.5 h-3.5" /> AES-256-GCM
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#141413]">
              Phone Number ID
            </label>
            <input
              type="text"
              required
              value={phoneNumberId}
              onChange={e => setPhoneNumberId(e.target.value)}
              placeholder="Ej: 109998887776655"
              className="w-full h-9 px-3 text-xs font-mono bg-[#FAF8F5] border border-[#D5D2C8] rounded-md focus:bg-white focus:border-[#0F291E] focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#141413]">
              WhatsApp Business Account ID (WABA)
            </label>
            <input
              type="text"
              required
              value={wabaId}
              onChange={e => setWabaId(e.target.value)}
              placeholder="Ej: 204445556667778"
              className="w-full h-9 px-3 text-xs font-mono bg-[#FAF8F5] border border-[#D5D2C8] rounded-md focus:bg-white focus:border-[#0F291E] focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#141413]">
              Número público de WhatsApp
            </label>
            <input
              type="text"
              value={phoneNumber}
              onChange={e => setPhoneNumber(e.target.value)}
              placeholder="+57 300 000 0000"
              className="w-full h-9 px-3 text-xs font-mono bg-[#FAF8F5] border border-[#D5D2C8] rounded-md focus:bg-white focus:border-[#0F291E] focus:outline-none"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-[#141413]">
            System User Access Token permanente
            {connection?.maskedToken && (
              <span className="ml-2 font-mono text-[11px] font-normal text-[#8A8884]">
                Guardado: {connection.maskedToken}
              </span>
            )}
          </label>
          <input
            type="password"
            value={accessToken}
            onChange={e => setAccessToken(e.target.value)}
            placeholder={
              connection
                ? 'Deja vacío para conservar el token cifrado actual, o pega uno nuevo para rotarlo'
                : 'EAAG...'
            }
            className="w-full h-9 px-3 text-xs font-mono bg-[#FAF8F5] border border-[#D5D2C8] rounded-md focus:bg-white focus:border-[#0F291E] focus:outline-none"
          />
        </div>

        <div className="pt-3 border-t border-[#E8E6DF] flex items-center justify-between gap-4">
          <Switch
            checked={coexistenceEnabled}
            onCheckedChange={setCoexistenceEnabled}
            label="Activar Coexistencia (WhatsApp Business App + Cloud API)"
            description="Si respondes manualmente desde el celular del negocio, Agilizio detecta smb_message_echoes y pausa la IA en ese chat automáticamente."
          />
        </div>

        <div className="pt-3 border-t border-[#E8E6DF] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Button
              type="submit"
              variant="primary"
              size="sm"
              isLoading={saving}
              leftIcon={<Save className="w-3.5 h-3.5" />}
            >
              Guardar y cifrar credenciales
            </Button>

            {connection?.isActive && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                isLoading={testing}
                leftIcon={<Activity className="w-3.5 h-3.5" />}
                onClick={handleLiveTest}
              >
                Probar conexión en vivo
              </Button>
            )}
          </div>

          {connection?.isActive && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              leftIcon={<Unplug className="w-3.5 h-3.5" />}
              onClick={handleDisconnect}
            >
              Desactivar canal
            </Button>
          )}
        </div>
      </form>

      {/* Capabilities summary */}
      <section className="rounded-xl border border-[#E8E6DF] bg-[#F3F1EC]/70 p-4 flex items-start gap-3">
        <Smartphone className="w-4 h-4 text-[#0F291E] shrink-0 mt-0.5" />
        <div className="text-xs text-[#575653] space-y-1">
          <p className="font-semibold text-[#141413]">
            Capacidades activas en el webhook de Agilizio
          </p>
          <p>
            Comprensión nativa de notas de voz (audio OGG/MP3) e imágenes/comprobantes con Gemini 4 Hydrogen, validación HMAC SHA-256 obligatoria, consolidación de ráfagas de mensajes consecutivos y protección contra Prompt Injection antes del modelo.
          </p>
        </div>
      </section>
    </div>
  );
}
