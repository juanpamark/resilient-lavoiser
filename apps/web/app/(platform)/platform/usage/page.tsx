import React from 'react';
import { getPlatformOverviewAction } from '@/lib/actions/platform.actions';

export const dynamic = 'force-dynamic';

export default async function PlatformUsagePage() {
  const res = await getPlatformOverviewAction();

  if (!res.success || !res.data) {
    return (
      <div className="max-w-5xl mx-auto p-6">
        <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-xs text-red-800">
          {res.error || 'Error cargando consumo de IA.'}
        </div>
      </div>
    );
  }

  const { kpis, usageByModel, businesses } = res.data;

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-[#141413]">
          Consumo de IA y Cuotas de Tokens
        </h1>
        <p className="text-xs text-[#575653] mt-0.5">
          Telemetría real del mes en curso desde `ai_usage_logs` (Gemini 4 Hydrogen y Flash-Lite).
        </p>
      </div>

      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="rounded-xl border border-[#E8E6DF] bg-white p-4">
          <span className="text-xs text-[#575653]">Tokens totales del mes</span>
          <p className="mt-2 text-2xl font-semibold metric-mono text-[#141413]">
            {kpis.monthlyTokensUsed.toLocaleString('es-CO')}
          </p>
        </div>

        <div className="rounded-xl border border-[#E8E6DF] bg-white p-4">
          <span className="text-xs text-[#575653]">Costo acumulado IA (USD)</span>
          <p className="mt-2 text-2xl font-semibold metric-mono text-[#141413]">
            ${kpis.monthlyAiCostUsd.toFixed(4)}
          </p>
        </div>

        <div className="rounded-xl border border-[#E8E6DF] bg-white p-4">
          <span className="text-xs text-[#575653]">Modelos activos</span>
          <p className="mt-2 text-2xl font-semibold metric-mono text-[#141413]">
            {usageByModel.length}
          </p>
        </div>
      </section>

      {/* Breakdown by Model */}
      <section className="rounded-xl border border-[#E8E6DF] bg-white p-5 space-y-3">
        <h2 className="text-sm font-semibold text-[#141413]">Consumo por modelo</h2>
        {usageByModel.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E8E6DF] text-[11px] text-[#575653]">
                  <th className="py-2">Modelo</th>
                  <th className="py-2 text-right">Solicitudes</th>
                  <th className="py-2 text-right">Tokens</th>
                  <th className="py-2 text-right">Latencia media</th>
                  <th className="py-2 text-right">Costo USD</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E6DF]">
                {usageByModel.map(m => (
                  <tr key={m.model}>
                    <td className="py-2.5 font-mono text-[#141413]">{m.model}</td>
                    <td className="py-2.5 text-right font-mono metric-mono">
                      {m.requests}
                    </td>
                    <td className="py-2.5 text-right font-mono metric-mono">
                      {m.tokens.toLocaleString('es-CO')}
                    </td>
                    <td className="py-2.5 text-right font-mono metric-mono text-[#575653]">
                      {m.avgLatencyMs}ms
                    </td>
                    <td className="py-2.5 text-right font-mono metric-mono font-semibold">
                      ${m.costUsd.toFixed(4)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-xs text-[#8A8884] py-4">
            Aún no hay consumo registrado este mes en `ai_usage_logs`.
          </p>
        )}
      </section>

      {/* Quota by Business */}
      <section className="rounded-xl border border-[#E8E6DF] bg-white p-5 space-y-3">
        <h2 className="text-sm font-semibold text-[#141413]">
          Uso de cuota por negocio
        </h2>
        <div className="divide-y divide-[#E8E6DF]">
          {businesses.map(b => {
            const pct = Math.min(
              100,
              b.monthlyTokenLimit > 0
                ? Math.round((b.monthlyTokensUsed / b.monthlyTokenLimit) * 100)
                : 0
            );
            return (
              <div key={b.id} className="py-3 space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#141413]">
                    {b.name}{' '}
                    <span className="text-[#8A8884] font-normal">({b.planTier})</span>
                  </span>
                  <span className="font-mono metric-mono text-[#575653]">
                    {b.monthlyTokensUsed.toLocaleString('es-CO')} /{' '}
                    {b.monthlyTokenLimit.toLocaleString('es-CO')} tok ({pct}%)
                  </span>
                </div>
                <div className="w-full h-1.5 bg-[#F3F1EC] rounded-full overflow-hidden">
                  <div
                    className={[
                      'h-full rounded-full',
                      pct >= 85 ? 'bg-amber-500' : 'bg-[#0F291E]',
                    ].join(' ')}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
