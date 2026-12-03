'use client';

import * as React from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import { Download, BarChart3, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  getBusinessAnalyticsAction,
  type BusinessAnalyticsData,
} from '@/lib/actions/dashboard.actions';

export default function BusinessAnalyticsPage() {
  const [data, setData] = React.useState<BusinessAnalyticsData | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const loadAnalytics = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await getBusinessAnalyticsAction();
    if (res.success && res.data) {
      setData(res.data);
    } else {
      setError(res.error || 'Error cargando analítica.');
    }
    setLoading(false);
  }, []);

  React.useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  const handleExportCsv = () => {
    if (!data) return;
    const rows = [
      ['Métrica', 'Valor'],
      ['Negocio', data.businessName],
      ['Conversaciones totales', String(data.summary.totalConversations)],
      ['Tasa automatización IA (%)', String(data.summary.automationRatePct)],
      ['Pedidos confirmados', String(data.summary.totalOrdersConfirmed)],
      ['Ingresos confirmados (COP)', String(data.summary.totalSalesRevenueCop)],
      ['Citas / Reservas activas', String(data.summary.totalAppointments)],
      ['Tokens IA mes', String(data.summary.monthlyTokensUsed)],
      ['Costo IA estimado (USD)', String(data.summary.monthlyAiCostUsd)],
      ['Latencia promedio (ms)', String(data.summary.avgLatencyMs)],
    ];
    const csv = rows.map(r => r.map(v => `"${v.replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `agilizio-analitica-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto p-6 space-y-5 animate-pulse">
        <div className="h-8 w-56 bg-[#E8E6DF] rounded" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map(i => (
            <div key={i} className="h-24 bg-white border border-[#E8E6DF] rounded-xl" />
          ))}
        </div>
        <div className="h-72 bg-white border border-[#E8E6DF] rounded-xl" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="max-w-4xl mx-auto p-6">
        <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-xs text-red-800 space-y-3">
          <p>{error || 'Error cargando analítica.'}</p>
          <Button variant="outline" size="xs" onClick={loadAnalytics}>
            Reintentar
          </Button>
        </div>
      </div>
    );
  }

  const hasHourlyActivity = data.hourlyTraffic.some(
    h => h.customerMessages > 0 || h.aiMessages > 0 || h.humanMessages > 0
  );

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#141413]">
            Analítica y Observabilidad
          </h1>
          <p className="text-xs text-[#575653] mt-0.5">
            Métricas reales desde PostgreSQL (`v_agent_performance_metrics`, `v_hourly_message_distribution` y `ai_usage_logs`).
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            leftIcon={<Download className="w-3.5 h-3.5" />}
            onClick={handleExportCsv}
          >
            Exportar CSV
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={loadAnalytics}
            title="Actualizar"
          >
            <RefreshCw className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {/* KPIs */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-xl border border-[#E8E6DF] bg-white p-4">
          <span className="text-xs text-[#575653]">Ingresos confirmados</span>
          <p className="mt-2 text-2xl font-semibold metric-mono text-[#141413]">
            ${Math.round(data.summary.totalSalesRevenueCop).toLocaleString('es-CO')}
          </p>
          <span className="text-[11px] text-[#8A8884] font-mono metric-mono">
            {data.summary.totalOrdersConfirmed} pedidos · {data.summary.totalAppointments} citas
          </span>
        </div>

        <div className="rounded-xl border border-[#E8E6DF] bg-white p-4">
          <span className="text-xs text-[#575653]">Automatización IA</span>
          <p className="mt-2 text-2xl font-semibold metric-mono text-[#065F46]">
            {data.summary.automationRatePct}%
          </p>
          <span className="text-[11px] text-[#8A8884] font-mono metric-mono">
            {data.summary.totalConversations} chats · {data.summary.humanHandledConversations} handoff
          </span>
        </div>

        <div className="rounded-xl border border-[#E8E6DF] bg-white p-4">
          <span className="text-xs text-[#575653]">Consumo IA (mes)</span>
          <p className="mt-2 text-2xl font-semibold metric-mono text-[#141413]">
            {data.summary.monthlyTokensUsed.toLocaleString('es-CO')}
          </p>
          <span className="text-[11px] text-[#8A8884] font-mono metric-mono">
            tokens · ${data.summary.monthlyAiCostUsd.toFixed(4)} USD
          </span>
        </div>

        <div className="rounded-xl border border-[#E8E6DF] bg-white p-4">
          <span className="text-xs text-[#575653]">Latencia promedio</span>
          <p className="mt-2 text-2xl font-semibold metric-mono text-[#141413]">
            {data.summary.avgLatencyMs > 0 ? `${data.summary.avgLatencyMs}ms` : '—'}
          </p>
          <span className="text-[11px] text-[#8A8884]">
            Gemini 4 Interactions API
          </span>
        </div>
      </section>

      {/* Hourly Distribution Chart */}
      <section className="rounded-xl border border-[#E8E6DF] bg-white p-5 space-y-4">
        <div>
          <h2 className="text-sm font-semibold text-[#141413]">
            Distribución horaria de mensajes
          </h2>
          <p className="text-xs text-[#575653]">
            Volumen de mensajes de clientes vs. respuestas automáticas de IA por hora del día.
          </p>
        </div>

        {hasHourlyActivity ? (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.hourlyTraffic}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E8E6DF" vertical={false} />
                <XAxis
                  dataKey="hour"
                  tick={{ fontSize: 10, fill: '#8A8884' }}
                  interval={2}
                />
                <YAxis tick={{ fontSize: 10, fill: '#8A8884' }} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    fontSize: '12px',
                    borderRadius: '8px',
                    borderColor: '#E8E6DF',
                  }}
                />
                <Bar
                  dataKey="customerMessages"
                  name="Clientes"
                  fill="#0F291E"
                  radius={[3, 3, 0, 0]}
                />
                <Bar
                  dataKey="aiMessages"
                  name="Agente IA"
                  fill="#10B981"
                  radius={[3, 3, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="py-12 text-center space-y-2 border border-dashed border-[#E8E6DF] rounded-lg">
            <BarChart3 className="w-7 h-7 text-[#8A8884] mx-auto" />
            <p className="text-xs text-[#575653]">
              Aún no hay suficientes mensajes registrados para graficar la curva horaria.
            </p>
          </div>
        )}
      </section>

      {/* Tools & Models Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="rounded-xl border border-[#E8E6DF] bg-white p-5 space-y-3">
          <h2 className="text-sm font-semibold text-[#141413]">
            Ejecución de herramientas (`tool_execution_logs`)
          </h2>
          {data.toolUsage.length > 0 ? (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E8E6DF] text-[11px] text-[#575653]">
                  <th className="py-2">Herramienta</th>
                  <th className="py-2 text-right">Llamadas</th>
                  <th className="py-2 text-right">Éxito</th>
                  <th className="py-2 text-right">Tiempo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E6DF]">
                {data.toolUsage.map(t => (
                  <tr key={t.toolName}>
                    <td className="py-2 font-mono text-[#141413]">{t.toolName}</td>
                    <td className="py-2 text-right font-mono metric-mono">{t.executions}</td>
                    <td className="py-2 text-right font-mono metric-mono text-[#065F46]">
                      {t.successRatePct}%
                    </td>
                    <td className="py-2 text-right font-mono metric-mono text-[#575653]">
                      {t.avgDurationMs}ms
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="text-xs text-[#8A8884] py-4">
              No hay ejecuciones de herramientas registradas en conversaciones en vivo todavía.
            </p>
          )}
        </section>

        <section className="rounded-xl border border-[#E8E6DF] bg-white p-5 space-y-3">
          <h2 className="text-sm font-semibold text-[#141413]">
            Desglose por modelo (`v_monthly_ai_usage`)
          </h2>
          {data.modelBreakdown.length > 0 ? (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E8E6DF] text-[11px] text-[#575653]">
                  <th className="py-2">Modelo</th>
                  <th className="py-2 text-right">Turnos</th>
                  <th className="py-2 text-right">Tokens</th>
                  <th className="py-2 text-right">Costo USD</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E6DF]">
                {data.modelBreakdown.map(m => (
                  <tr key={m.model}>
                    <td className="py-2 font-mono text-[#141413]">{m.model}</td>
                    <td className="py-2 text-right font-mono metric-mono">{m.requests}</td>
                    <td className="py-2 text-right font-mono metric-mono">
                      {m.tokens.toLocaleString('es-CO')}
                    </td>
                    <td className="py-2 text-right font-mono metric-mono font-semibold">
                      ${m.costUsd.toFixed(4)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="text-xs text-[#8A8884] py-4">
              El consumo por modelo aparecerá aquí tras las primeras conversaciones en WhatsApp.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
