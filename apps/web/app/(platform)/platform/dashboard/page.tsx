import React from 'react';
import Link from 'next/link';
import { ArrowRight, ExternalLink } from 'lucide-react';
import {
  getPlatformOverviewAction,
  impersonateBusinessAction,
} from '@/lib/actions/platform.actions';
import { getIndustryProfile } from '@/lib/industry-dictionary';
import { StatusPill } from '@/components/ui/status-pill';

export const dynamic = 'force-dynamic';

export default async function PlatformDashboardPage() {
  const res = await getPlatformOverviewAction();

  if (!res.success || !res.data) {
    return (
      <div className="max-w-5xl mx-auto p-6">
        <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-xs text-red-800">
          {res.error || 'No se pudo cargar el resumen de plataforma.'}
        </div>
      </div>
    );
  }

  const { kpis, businesses, recentAuditLogs } = res.data;

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#141413]">
            Resumen Global de Agencia
          </h1>
          <p className="text-xs text-[#575653] mt-0.5">
            Control multi-tenant en tiempo real sobre todos los negocios operando en Agilizio.
          </p>
        </div>

        <Link
          href="/platform/businesses"
          className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md bg-[#0F291E] hover:bg-[#163829] text-white text-xs font-medium transition-colors"
        >
          Gestionar negocios
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-xl border border-[#E8E6DF] bg-white p-4">
          <span className="text-xs text-[#575653]">Negocios activos</span>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-semibold metric-mono text-[#141413]">
              {kpis.activeBusinesses}
            </span>
            <span className="text-[11px] text-[#065F46] font-mono metric-mono">
              {kpis.connectedWhatsAppCount} con WABA
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-[#E8E6DF] bg-white p-4">
          <span className="text-xs text-[#575653]">Conversaciones globales</span>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-semibold metric-mono text-[#141413]">
              {kpis.totalConversations.toLocaleString('es-CO')}
            </span>
            <span className="text-[11px] text-[#065F46] font-mono metric-mono">
              {kpis.avgAutomationRatePct}% IA
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-[#E8E6DF] bg-white p-4">
          <span className="text-xs text-[#575653]">GMV procesado (COP)</span>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-semibold metric-mono text-[#141413]">
              ${Math.round(kpis.totalGmvCop).toLocaleString('es-CO')}
            </span>
            <span className="text-[11px] text-[#575653] font-mono metric-mono">
              {kpis.totalOrdersConfirmed} órdenes
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-[#E8E6DF] bg-white p-4">
          <span className="text-xs text-[#575653]">Costo IA este mes</span>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-semibold metric-mono text-[#141413]">
              ${kpis.monthlyAiCostUsd.toFixed(4)}
            </span>
            <span className="text-[11px] text-[#575653] font-mono metric-mono">
              {kpis.monthlyTokensUsed.toLocaleString('es-CO')} tok
            </span>
          </div>
        </div>
      </section>

      {/* Tenants Quick Table */}
      <section className="rounded-xl border border-[#E8E6DF] bg-white overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#E8E6DF] flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#141413]">
            Cartera de negocios ({businesses.length})
          </h2>
          <Link
            href="/platform/businesses"
            className="text-xs font-medium text-[#0F291E] hover:underline"
          >
            Provisionar nuevo negocio
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#E8E6DF] bg-[#FAF8F5] text-[11px] text-[#575653]">
                <th className="py-2.5 px-4">Negocio</th>
                <th className="py-2.5 px-3">Vertical</th>
                <th className="py-2.5 px-3">WhatsApp</th>
                <th className="py-2.5 px-3 text-right">Catálogo</th>
                <th className="py-2.5 px-3 text-right">Conversaciones</th>
                <th className="py-2.5 px-4 text-right">Acceso</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8E6DF]">
              {businesses.map(biz => {
                const prof = getIndustryProfile(biz.industry);
                return (
                  <tr key={biz.id} className="hover:bg-[#FAF8F5]/70">
                    <td className="py-3 px-4">
                      <p className="font-semibold text-[#141413]">{biz.name}</p>
                      <p className="text-[11px] font-mono text-[#8A8884]">
                        /menu/{biz.slug} · {biz.planTier}
                      </p>
                    </td>
                    <td className="py-3 px-3 text-[#575653]">{prof.shortLabel}</td>
                    <td className="py-3 px-3">
                      <StatusPill
                        status={biz.whatsappConnected ? 'ai_active' : 'neutral'}
                        label={biz.whatsappConnected ? 'Conectado' : 'Sin canal'}
                      />
                    </td>
                    <td className="py-3 px-3 text-right font-mono metric-mono">
                      {biz.productsCount}
                    </td>
                    <td className="py-3 px-3 text-right font-mono metric-mono">
                      {biz.totalConversations}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <form
                        action={impersonateBusinessAction.bind(null, biz.id)}
                        className="inline-block"
                      >
                        <button
                          type="submit"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#D5D2C8] bg-white hover:bg-[#FAF8F5] text-xs font-medium text-[#141413] cursor-pointer"
                        >
                          Entrar al panel
                          <ExternalLink className="w-3 h-3" />
                        </button>
                      </form>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Audit Log */}
      <section className="rounded-xl border border-[#E8E6DF] bg-white p-5 space-y-3">
        <h2 className="text-sm font-semibold text-[#141413]">
          Auditoría reciente (`audit_logs`)
        </h2>
        {recentAuditLogs.length > 0 ? (
          <div className="divide-y divide-[#E8E6DF] text-xs">
            {recentAuditLogs.map(log => (
              <div
                key={log.id}
                className="py-2 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <span className="font-mono text-[11px] font-semibold text-[#0F291E] mr-2">
                    {log.action}
                  </span>
                  <span className="text-[#575653]">{log.businessName}</span>
                </div>
                <span className="font-mono metric-mono text-[11px] text-[#8A8884] shrink-0">
                  {new Date(log.createdAt).toLocaleString('es-CO')}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-[#8A8884]">
            Aún no se han registrado eventos de auditoría administrativa.
          </p>
        )}
      </section>
    </div>
  );
}
