import React from 'react';
import { getPlatformOverviewAction } from '@/lib/actions/platform.actions';
import { getIndustryProfile } from '@/lib/industry-dictionary';

export const dynamic = 'force-dynamic';

export default async function PlatformAnalyticsPage() {
  const res = await getPlatformOverviewAction();

  if (!res.success || !res.data) {
    return (
      <div className="max-w-5xl mx-auto p-6">
        <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-xs text-red-800">
          {res.error || 'Error cargando métricas de agencia.'}
        </div>
      </div>
    );
  }

  const { businesses } = res.data;

  // Aggregate by industry vertical
  const verticalMap = new Map<
    string,
    {
      industry: string;
      tenants: number;
      conversations: number;
      orders: number;
      gmvCop: number;
      aiCostUsd: number;
    }
  >();

  for (const b of businesses) {
    const entry = verticalMap.get(b.industry) || {
      industry: b.industry,
      tenants: 0,
      conversations: 0,
      orders: 0,
      gmvCop: 0,
      aiCostUsd: 0,
    };
    entry.tenants += 1;
    entry.conversations += b.totalConversations;
    entry.orders += b.totalOrdersConfirmed;
    entry.gmvCop += b.totalSalesRevenueCop;
    entry.aiCostUsd += b.monthlyAiCostUsd;
    verticalMap.set(b.industry, entry);
  }

  const verticals = Array.from(verticalMap.values()).sort(
    (a, b) => b.tenants - a.tenants
  );

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-[#141413]">
          Métricas por Vertical y Rendimiento
        </h1>
        <p className="text-xs text-[#575653] mt-0.5">
          Desempeño comercial y costo operativo de IA agrupado por sector industrial.
        </p>
      </div>

      <section className="rounded-xl border border-[#E8E6DF] bg-white overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#E8E6DF]">
          <h2 className="text-sm font-semibold text-[#141413]">
            Resumen por vertical de negocio
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#E8E6DF] bg-[#FAF8F5] text-[11px] text-[#575653]">
                <th className="py-2.5 px-4">Vertical</th>
                <th className="py-2.5 px-3 text-right">Negocios</th>
                <th className="py-2.5 px-3 text-right">Conversaciones</th>
                <th className="py-2.5 px-3 text-right">Órdenes</th>
                <th className="py-2.5 px-3 text-right">GMV (COP)</th>
                <th className="py-2.5 px-4 text-right">Costo IA mes (USD)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8E6DF]">
              {verticals.map(v => {
                const prof = getIndustryProfile(v.industry);
                return (
                  <tr key={v.industry}>
                    <td className="py-3 px-4 font-medium text-[#141413]">
                      {prof.label}
                    </td>
                    <td className="py-3 px-3 text-right font-mono metric-mono">
                      {v.tenants}
                    </td>
                    <td className="py-3 px-3 text-right font-mono metric-mono">
                      {v.conversations.toLocaleString('es-CO')}
                    </td>
                    <td className="py-3 px-3 text-right font-mono metric-mono">
                      {v.orders}
                    </td>
                    <td className="py-3 px-3 text-right font-mono metric-mono font-semibold">
                      ${Math.round(v.gmvCop).toLocaleString('es-CO')}
                    </td>
                    <td className="py-3 px-4 text-right font-mono metric-mono text-[#065F46]">
                      ${v.aiCostUsd.toFixed(4)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
