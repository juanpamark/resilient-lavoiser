'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Circle,
  MessageSquare,
  ClipboardList,
  BookOpen,
  Smartphone,
  Bot,
  ExternalLink,
  ArrowRight,
  Clock,
  RefreshCw,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { StatusPill } from '@/components/ui/status-pill';
import { Switch } from '@/components/ui/switch';
import {
  getDashboardOverviewAction,
  updateBusinessOperationalSettingsAction,
  type DashboardOverviewData,
} from '@/lib/actions/dashboard.actions';
import { getIndustryProfile } from '@/lib/industry-dictionary';

function formatCop(amount: number): string {
  return `$${Math.round(amount).toLocaleString('es-CO')}`;
}

export default function BusinessDashboardPage() {
  const [data, setData] = React.useState<DashboardOverviewData | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [savingSwitch, setSavingSwitch] = React.useState<string | null>(null);

  const loadData = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await getDashboardOverviewAction();
    if (res.success && res.data) {
      setData(res.data);
    } else {
      setError(res.error || 'No se pudo cargar el resumen operativo.');
    }
    setLoading(false);
  }, []);

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleToggleSwitch = async (
    key: 'acceptingOrders' | 'acceptingReservations' | 'autoAiReply',
    nextVal: boolean
  ) => {
    if (!data) return;
    setSavingSwitch(key);
    setData({
      ...data,
      switches: { ...data.switches, [key]: nextVal },
    });
    await updateBusinessOperationalSettingsAction({ [key]: nextVal });
    setSavingSwitch(null);
  };

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto p-6 space-y-6 animate-pulse">
        <div className="h-8 w-64 bg-[#E8E6DF] rounded-md" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map(i => (
            <div key={i} className="h-24 bg-white border border-[#E8E6DF] rounded-xl" />
          ))}
        </div>
        <div className="h-64 bg-white border border-[#E8E6DF] rounded-xl" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="max-w-4xl mx-auto p-6">
        <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-800 space-y-3">
          <p className="font-medium">{error || 'Error cargando el panel.'}</p>
          <Button variant="outline" size="sm" onClick={loadData}>
            Reintentar
          </Button>
        </div>
      </div>
    );
  }

  const profile = getIndustryProfile(data.shell.industry);
  const { kpis, onboarding, switches } = data;

  const checklistSteps = [
    {
      label: `Cargar ${profile.itemPlural.toLowerCase()} en el catálogo (${onboarding.productsCount} activos)`,
      done: onboarding.hasProducts,
      href: '/business/catalog',
      actionLabel: 'Ir al catálogo',
    },
    {
      label: 'Configurar identidad e instrucciones del agente IA',
      done: onboarding.hasActiveAgent,
      href: '/business/agent',
      actionLabel: 'Configurar agente',
    },
    {
      label: 'Añadir preguntas frecuentes o documentos RAG',
      done: onboarding.hasKnowledgeOrFaq,
      href: '/business/agent',
      actionLabel: 'Agregar conocimiento',
    },
    {
      label: 'Conectar línea oficial de WhatsApp Cloud API',
      done: onboarding.hasWhatsAppConnected,
      href: '/business/channels',
      actionLabel: 'Conectar WhatsApp',
    },
  ];

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#141413]">
            {data.shell.businessName}
          </h1>
          <p className="text-xs text-[#575653] mt-0.5">
            {profile.label} · Resumen operativo en tiempo real
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <StatusPill
            status={data.shell.whatsappConnected ? 'ai_active' : 'human_handoff'}
            label={
              data.shell.whatsappConnected
                ? 'WhatsApp conectado'
                : 'WhatsApp pendiente'
            }
            pulse={data.shell.whatsappConnected}
          />
          <Link
            href={`/menu/${data.shell.businessSlug}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Button
              variant="outline"
              size="sm"
              rightIcon={<ExternalLink className="w-3.5 h-3.5" />}
            >
              {profile.publicCatalogLabel}
            </Button>
          </Link>
          <Button
            variant="ghost"
            size="icon"
            onClick={loadData}
            title="Actualizar datos"
            aria-label="Actualizar datos"
          >
            <RefreshCw className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {/* Onboarding Checklist (shown until all 4 core steps are active) */}
      {onboarding.completedSteps < onboarding.totalSteps && (
        <section className="rounded-xl border border-[#E8E6DF] bg-white p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-[#141413]">
                Puesta en marcha de tu agente
              </h2>
              <p className="text-xs text-[#575653] mt-0.5">
                Completa estos pasos para atender clientes automáticamente por WhatsApp.
              </p>
            </div>
            <span className="text-xs font-mono metric-mono font-semibold text-[#0F291E] bg-[#ECFDF5] border border-[#A7F3D0] px-2.5 py-1 rounded-md">
              {onboarding.completedSteps} / {onboarding.totalSteps} listos
            </span>
          </div>

          <div className="divide-y divide-[#E8E6DF] border-t border-[#E8E6DF]">
            {checklistSteps.map(step => (
              <div
                key={step.label}
                className="py-2.5 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {step.done ? (
                    <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" />
                  ) : (
                    <Circle className="w-4 h-4 text-[#D5D2C8] shrink-0" />
                  )}
                  <span
                    className={[
                      'text-xs truncate',
                      step.done
                        ? 'text-[#8A8884] line-through'
                        : 'text-[#141413] font-medium',
                    ].join(' ')}
                  >
                    {step.label}
                  </span>
                </div>
                {!step.done && (
                  <Link
                    href={step.href}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#0F291E] hover:underline shrink-0"
                  >
                    {step.actionLabel}
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-xl border border-[#E8E6DF] bg-white p-4">
          <span className="text-xs text-[#575653]">Conversaciones hoy</span>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-semibold metric-mono text-[#141413]">
              {kpis.conversationsToday}
            </span>
            <span className="text-[11px] font-mono metric-mono text-[#065F46]">
              {kpis.automationRatePct}% IA
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-[#E8E6DF] bg-white p-4">
          <span className="text-xs text-[#575653]">Esperando asesor humano</span>
          <div className="mt-2 flex items-baseline justify-between">
            <span
              className={[
                'text-2xl font-semibold metric-mono',
                kpis.waitingHandoff > 0 ? 'text-[#D97706]' : 'text-[#141413]',
              ].join(' ')}
            >
              {kpis.waitingHandoff}
            </span>
            <Link
              href="/business/inbox"
              className="text-[11px] font-medium text-[#0F291E] hover:underline"
            >
              Abrir bandeja
            </Link>
          </div>
        </div>

        <div className="rounded-xl border border-[#E8E6DF] bg-white p-4">
          <span className="text-xs text-[#575653]">Ventas registradas hoy</span>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-semibold metric-mono text-[#141413]">
              {formatCop(kpis.revenueTodayCop)}
            </span>
            <span className="text-[11px] font-mono metric-mono text-[#575653]">
              {kpis.ordersToday} pedidos
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-[#E8E6DF] bg-white p-4">
          <span className="text-xs text-[#575653]">
            {profile.appointmentsTabLabel} próximas
          </span>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-semibold metric-mono text-[#141413]">
              {kpis.upcomingAppointments}
            </span>
            <Link
              href="/business/orders"
              className="text-[11px] font-medium text-[#0F291E] hover:underline"
            >
              Ver agenda
            </Link>
          </div>
        </div>
      </section>

      {/* Operational Switches + Quick Links */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <section className="rounded-xl border border-[#E8E6DF] bg-white p-5 space-y-4">
          <h2 className="text-sm font-semibold text-[#141413]">
            Controles de operación
          </h2>

          <div className="space-y-3.5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[#141413]">
                  Respuesta automática con IA
                </p>
                <p className="text-[11px] text-[#8A8884]">
                  Motor Gemini 4 Hydrogen activo en conversaciones nuevas
                </p>
              </div>
              <Switch
                checked={switches.autoAiReply}
                disabled={savingSwitch === 'autoAiReply'}
                onCheckedChange={val => handleToggleSwitch('autoAiReply', val)}
              />
            </div>

            <div className="flex items-center justify-between gap-3 pt-3 border-t border-[#E8E6DF]">
              <div>
                <p className="text-xs font-medium text-[#141413]">
                  Recibir {profile.ordersTabLabel.toLowerCase()}
                </p>
                <p className="text-[11px] text-[#8A8884]">
                  Habilita la toma de órdenes verificadas contra catálogo
                </p>
              </div>
              <Switch
                checked={switches.acceptingOrders}
                disabled={savingSwitch === 'acceptingOrders'}
                onCheckedChange={val => handleToggleSwitch('acceptingOrders', val)}
              />
            </div>

            <div className="flex items-center justify-between gap-3 pt-3 border-t border-[#E8E6DF]">
              <div>
                <p className="text-xs font-medium text-[#141413]">
                  Recibir {profile.appointmentsTabLabel.toLowerCase()}
                </p>
                <p className="text-[11px] text-[#8A8884]">
                  Permite consultar disponibilidad y confirmar agenda
                </p>
              </div>
              <Switch
                checked={switches.acceptingReservations}
                disabled={savingSwitch === 'acceptingReservations'}
                onCheckedChange={val =>
                  handleToggleSwitch('acceptingReservations', val)
                }
              />
            </div>
          </div>
        </section>

        {/* Recent Conversations */}
        <section className="rounded-xl border border-[#E8E6DF] bg-white p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-[#141413]">
                Conversaciones recientes
              </h2>
              <Link
                href="/business/inbox"
                className="text-xs font-medium text-[#0F291E] hover:underline"
              >
                Ver todas
              </Link>
            </div>

            {data.recentConversations.length > 0 ? (
              <div className="divide-y divide-[#E8E6DF]">
                {data.recentConversations.map(conv => (
                  <Link
                    key={conv.id}
                    href="/business/inbox"
                    className="py-2.5 flex items-center justify-between gap-2 hover:bg-[#FAF8F5] -mx-2 px-2 rounded-md transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[#141413] truncate">
                        {conv.customerName}
                      </p>
                      <p className="text-[11px] font-mono metric-mono text-[#8A8884] truncate">
                        {conv.phone || 'Sin número'}
                      </p>
                    </div>
                    <StatusPill
                      status={
                        conv.status === 'waiting_for_human'
                          ? 'human_handoff'
                          : conv.status === 'active'
                            ? 'ai_active'
                            : 'neutral'
                      }
                      label={
                        conv.status === 'waiting_for_human'
                          ? 'Handoff'
                          : conv.status === 'human_active'
                            ? 'Humano'
                            : conv.status === 'closed'
                              ? 'Cerrado'
                              : 'IA'
                      }
                    />
                  </Link>
                ))}
              </div>
            ) : (
              <div className="py-8 text-center space-y-2">
                <MessageSquare className="w-6 h-6 text-[#8A8884] mx-auto" />
                <p className="text-xs text-[#575653]">
                  Aún no hay chats registrados en este negocio.
                </p>
                <Link
                  href="/business/agent"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#0F291E] hover:underline"
                >
                  Probar agente en el simulador
                  <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
            )}
          </div>
        </section>

        {/* Recent Orders */}
        <section className="rounded-xl border border-[#E8E6DF] bg-white p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-[#141413]">
                Últimos pedidos
              </h2>
              <Link
                href="/business/orders"
                className="text-xs font-medium text-[#0F291E] hover:underline"
              >
                Abrir tablero
              </Link>
            </div>

            {data.recentOrders.length > 0 ? (
              <div className="divide-y divide-[#E8E6DF]">
                {data.recentOrders.map(ord => (
                  <Link
                    key={ord.id}
                    href="/business/orders"
                    className="py-2.5 flex items-center justify-between gap-2 hover:bg-[#FAF8F5] -mx-2 px-2 rounded-md transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[#141413] truncate">
                        <span className="font-mono metric-mono text-[#575653] mr-1.5">
                          {ord.code}
                        </span>
                        {ord.customerName}
                      </p>
                      <p className="text-[11px] text-[#8A8884] flex items-center gap-1 mt-0.5">
                        <Clock className="w-3 h-3" />
                        {new Date(ord.createdAt).toLocaleTimeString('es-CO', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </p>
                    </div>
                    <span className="text-xs font-semibold metric-mono text-[#141413] shrink-0">
                      {formatCop(ord.total)}
                    </span>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="py-8 text-center space-y-2">
                <ClipboardList className="w-6 h-6 text-[#8A8884] mx-auto" />
                <p className="text-xs text-[#575653]">
                  Los pedidos creados por tu agente aparecerán aquí al instante.
                </p>
                <Link
                  href="/business/catalog"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#0F291E] hover:underline"
                >
                  Revisar {profile.catalogNavLabel.toLowerCase()}
                  <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Quick Actions Bar */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Link
          href="/business/agent"
          className="rounded-xl border border-[#E8E6DF] bg-white hover:border-[#D5D2C8] p-4 flex items-center justify-between transition-colors"
        >
          <div className="flex items-center gap-3">
            <Bot className="w-4 h-4 text-[#0F291E]" />
            <div>
              <p className="text-xs font-semibold text-[#141413]">
                Entrenar agente y RAG
              </p>
              <p className="text-[11px] text-[#8A8884]">
                Instrucciones, documentos y simulador real
              </p>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-[#8A8884]" />
        </Link>

        <Link
          href="/business/catalog"
          className="rounded-xl border border-[#E8E6DF] bg-white hover:border-[#D5D2C8] p-4 flex items-center justify-between transition-colors"
        >
          <div className="flex items-center gap-3">
            <BookOpen className="w-4 h-4 text-[#0F291E]" />
            <div>
              <p className="text-xs font-semibold text-[#141413]">
                {profile.catalogNavLabel}
              </p>
              <p className="text-[11px] text-[#8A8884]">
                Precios oficiales y control de agotados
              </p>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-[#8A8884]" />
        </Link>

        <Link
          href="/business/channels"
          className="rounded-xl border border-[#E8E6DF] bg-white hover:border-[#D5D2C8] p-4 flex items-center justify-between transition-colors"
        >
          <div className="flex items-center gap-3">
            <Smartphone className="w-4 h-4 text-[#0F291E]" />
            <div>
              <p className="text-xs font-semibold text-[#141413]">
                WhatsApp Cloud API
              </p>
              <p className="text-[11px] text-[#8A8884]">
                Coexistencia, webhook y prueba en vivo
              </p>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-[#8A8884]" />
        </Link>
      </section>
    </div>
  );
}
