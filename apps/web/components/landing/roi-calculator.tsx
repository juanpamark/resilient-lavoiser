'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

function formatCop(amount: number): string {
  return `$${Math.round(amount).toLocaleString('es-CO')}`;
}

export function RoiCalculator() {
  const [dailyChats, setDailyChats] = React.useState(45);
  const [averageTicketCop, setAverageTicketCop] = React.useState(65000);
  const [missedSalesPerDay, setMissedSalesPerDay] = React.useState(3);

  const metrics = React.useMemo(() => {
    const recoveredMonthlyOrders = missedSalesPerDay * 30;
    const recoveredRevenueCop = recoveredMonthlyOrders * averageTicketCop;
    const estimatedMonthlyClosed = Math.round(dailyChats * 0.3 * 30);
    const upsellExtraCop = Math.round(estimatedMonthlyClosed * 0.2 * 12000);
    const totalImpactCop = recoveredRevenueCop + upsellExtraCop;
    const proPlanCost = 290000;
    const roiMultiplier = Math.max(1, Math.round(totalImpactCop / proPlanCost));

    return {
      recoveredMonthlyOrders,
      recoveredRevenueCop,
      upsellExtraCop,
      totalImpactCop,
      roiMultiplier,
    };
  }, [dailyChats, averageTicketCop, missedSalesPerDay]);

  return (
    <section id="calculadora" className="py-20 px-6 lg:px-12 bg-[#FFFDF7]">
      <div className="max-w-6xl mx-auto">
        <div className="rounded-2xl border-2 border-[#111315] bg-white overflow-hidden grid grid-cols-1 lg:grid-cols-[1.05fr_0.95fr]">
          {/* Controls */}
          <div className="p-7 sm:p-9 space-y-6 border-b-2 lg:border-b-0 lg:border-r-2 border-[#111315]">
            <div className="space-y-1.5">
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-[-0.03em] text-[#111315]">
                Calcula cuánto dinero recuperas al responder en 1 segundo.
              </h2>
              <p className="text-sm text-[#4B4E52]">
                Ajusta los controles con el volumen real de tu WhatsApp comercial.
              </p>
            </div>

            <div className="space-y-5">
              <div className="space-y-2">
                <div className="flex justify-between text-xs sm:text-sm">
                  <label htmlFor="roi-chats" className="font-semibold text-[#111315]">
                    Conversaciones diarias en WhatsApp
                  </label>
                  <span className="font-mono metric-mono font-bold text-[#111315] bg-[#FFF7D6] px-2 py-0.5 rounded">
                    {dailyChats} / día
                  </span>
                </div>
                <input
                  id="roi-chats"
                  type="range"
                  min={15}
                  max={200}
                  step={5}
                  value={dailyChats}
                  onChange={e => setDailyChats(Number(e.target.value))}
                  className="w-full accent-[#111315] cursor-pointer"
                />
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-xs sm:text-sm">
                  <label htmlFor="roi-ticket" className="font-semibold text-[#111315]">
                    Valor promedio por venta o cita (COP)
                  </label>
                  <span className="font-mono metric-mono font-bold text-[#111315] bg-[#FFF7D6] px-2 py-0.5 rounded">
                    {formatCop(averageTicketCop)}
                  </span>
                </div>
                <input
                  id="roi-ticket"
                  type="range"
                  min={25000}
                  max={250000}
                  step={5000}
                  value={averageTicketCop}
                  onChange={e => setAverageTicketCop(Number(e.target.value))}
                  className="w-full accent-[#111315] cursor-pointer"
                />
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-xs sm:text-sm">
                  <label htmlFor="roi-missed" className="font-semibold text-[#111315]">
                    Clientes diarios que se enfrían por demora
                  </label>
                  <span className="font-mono metric-mono font-bold text-[#111315] bg-[#FFD233] px-2 py-0.5 rounded">
                    {missedSalesPerDay} / día
                  </span>
                </div>
                <input
                  id="roi-missed"
                  type="range"
                  min={1}
                  max={12}
                  step={1}
                  value={missedSalesPerDay}
                  onChange={e => setMissedSalesPerDay(Number(e.target.value))}
                  className="w-full accent-[#111315] cursor-pointer"
                />
              </div>
            </div>
          </div>

          {/* Live Output Panel in Ink + Solar Yellow */}
          <div className="p-7 sm:p-9 bg-[#111315] text-white flex flex-col justify-between gap-6">
            <div className="space-y-2">
              <span className="text-xs font-mono metric-mono font-bold text-[#FFD233]">
                IMPACTO MENSUAL ESTIMADO
              </span>
              <div className="text-3xl sm:text-4xl font-extrabold font-mono metric-mono text-white tracking-tight">
                +{formatCop(metrics.totalImpactCop)} COP
              </div>
              <p className="text-xs sm:text-sm text-white/75">
                Retorno aproximado de{' '}
                <strong className="font-mono metric-mono text-[#FFD233]">
                  {metrics.roiMultiplier}x
                </strong>{' '}
                frente al Plan Pro ($290.000 COP/mes).
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-4 rounded-xl bg-white/[0.06] border border-white/10">
                <span className="text-xs text-white/70 block">
                  Ventas recuperadas ({metrics.recoveredMonthlyOrders}/mes)
                </span>
                <span className="text-lg font-mono metric-mono font-bold text-white mt-1 block">
                  {formatCop(metrics.recoveredRevenueCop)}
                </span>
              </div>

              <div className="p-4 rounded-xl bg-white/[0.06] border border-white/10">
                <span className="text-xs text-white/70 block">
                  Sugerencias / upselling IA
                </span>
                <span className="text-lg font-mono metric-mono font-bold text-[#FFD233] mt-1 block">
                  +{formatCop(metrics.upsellExtraCop)}
                </span>
              </div>
            </div>

            <Link
              href="/signup"
              className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-5 rounded-xl bg-[#FFD233] hover:bg-[#F5B800] text-[#111315] font-extrabold text-sm transition-colors"
            >
              Comprobarlo 14 días gratis
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
