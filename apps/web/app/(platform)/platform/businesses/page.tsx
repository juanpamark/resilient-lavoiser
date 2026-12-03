'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  Plus,
  Search,
  ExternalLink,
  X,
  CheckCircle2,
  AlertCircle,
  PauseCircle,
  PlayCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { StatusPill } from '@/components/ui/status-pill';
import {
  getPlatformOverviewAction,
  provisionTenantAction,
  updateTenantStatusAction,
  impersonateBusinessAction,
  type PlatformBusinessSummary,
} from '@/lib/actions/platform.actions';
import {
  INDUSTRY_DICTIONARY,
  getIndustryProfile,
} from '@/lib/industry-dictionary';
import type { IndustryType, PlanTier } from '@platform/core';

export default function PlatformBusinessesPage() {
  const [businesses, setBusinesses] = React.useState<PlatformBusinessSummary[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [search, setSearch] = React.useState('');
  const [industryFilter, setIndustryFilter] = React.useState<string>('all');

  // Provision Form
  const [showCreate, setShowCreate] = React.useState(false);
  const [businessName, setBusinessName] = React.useState('');
  const [slug, setSlug] = React.useState('');
  const [industry, setIndustry] = React.useState<IndustryType>('food_and_beverage');
  const [planTier, setPlanTier] = React.useState<PlanTier>('pro');
  const [ownerEmail, setOwnerEmail] = React.useState('');
  const [ownerPassword, setOwnerPassword] = React.useState('');
  const [city, setCity] = React.useState('Bogotá');
  const [description, setDescription] = React.useState('');
  const [creating, setCreating] = React.useState(false);

  const [notice, setNotice] = React.useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const loadBusinesses = React.useCallback(async () => {
    setLoading(true);
    const res = await getPlatformOverviewAction();
    if (res.success && res.data) {
      setBusinesses(res.data.businesses);
    } else if (res.error) {
      setNotice({ type: 'error', text: res.error });
    }
    setLoading(false);
  }, []);

  React.useEffect(() => {
    void loadBusinesses();
  }, [loadBusinesses]);

  const handleProvision = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setNotice(null);

    const res = await provisionTenantAction({
      businessName,
      slug: slug || undefined,
      industry,
      planTier,
      ownerEmail,
      ownerPassword,
      city,
      description,
    });

    if (res.success) {
      setBusinessName('');
      setSlug('');
      setOwnerEmail('');
      setOwnerPassword('');
      setDescription('');
      setShowCreate(false);
      await loadBusinesses();
      setNotice({
        type: 'success',
        text: `Negocio aprovisionado correctamente (/menu/${res.slug}) con agente Gemini 4 Hydrogen listo.`,
      });
    } else {
      setNotice({ type: 'error', text: res.error || 'Error aprovisionando negocio.' });
    }

    setCreating(false);
  };

  const handleToggleStatus = async (biz: PlatformBusinessSummary) => {
    const nextStatus = biz.status === 'active' ? 'suspended' : 'active';
    const res = await updateTenantStatusAction(biz.id, nextStatus);
    if (res.success) {
      setBusinesses(prev =>
        prev.map(b => (b.id === biz.id ? { ...b, status: nextStatus } : b))
      );
    }
  };

  const filtered = React.useMemo(() => {
    return businesses.filter(b => {
      if (industryFilter !== 'all' && b.industry !== industryFilter) return false;
      const q = search.trim().toLowerCase();
      if (!q) return true;
      return (
        b.name.toLowerCase().includes(q) ||
        b.slug.toLowerCase().includes(q) ||
        b.planTier.toLowerCase().includes(q)
      );
    });
  }, [businesses, industryFilter, search]);

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#141413]">
            Negocios Multi-Tenant
          </h1>
          <p className="text-xs text-[#575653] mt-0.5">
            Aprovisiona clientes en cualquier vertical, configura sus cuotas e ingresa a su panel en 1 clic.
          </p>
        </div>

        <Button
          variant="primary"
          size="sm"
          leftIcon={<Plus className="w-3.5 h-3.5" />}
          onClick={() => setShowCreate(v => !v)}
        >
          Provisionar nuevo negocio
        </Button>
      </div>

      {notice && (
        <div
          className={[
            'rounded-lg border px-3.5 py-2.5 text-xs flex items-center justify-between gap-2',
            notice.type === 'success'
              ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
              : 'bg-red-50 border-red-200 text-red-800',
          ].join(' ')}
        >
          <span className="flex items-center gap-2">
            {notice.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            {notice.text}
          </span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {showCreate && (
        <form
          onSubmit={handleProvision}
          className="rounded-xl border border-[#D5D2C8] bg-white p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#141413]">
              Aprovisionar nuevo negocio (crea Tenant + Usuario Owner + Agente Gemini 4)
            </h2>
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="text-[#8A8884] hover:text-[#141413] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="space-y-1 sm:col-span-2">
              <label className="text-xs font-medium text-[#141413]">
                Nombre comercial
              </label>
              <input
                type="text"
                required
                value={businessName}
                onChange={e => setBusinessName(e.target.value)}
                placeholder="Ej: Clínica Sonrisas / Asadero La Brasa"
                className="w-full h-9 px-3 text-xs bg-[#FAF8F5] border border-[#D5D2C8] rounded-md"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-[#141413]">
                Vertical / Industria
              </label>
              <select
                value={industry}
                onChange={e => setIndustry(e.target.value as IndustryType)}
                className="w-full h-9 px-2.5 text-xs bg-[#FAF8F5] border border-[#D5D2C8] rounded-md"
              >
                {Object.values(INDUSTRY_DICTIONARY).map(ind => (
                  <option key={ind.id} value={ind.id}>
                    {ind.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-[#141413]">Plan</label>
              <select
                value={planTier}
                onChange={e => setPlanTier(e.target.value as PlanTier)}
                className="w-full h-9 px-2.5 text-xs bg-[#FAF8F5] border border-[#D5D2C8] rounded-md"
              >
                <option value="trial">Trial (14 días)</option>
                <option value="starter">Starter</option>
                <option value="growth">Growth</option>
                <option value="pro">Pro</option>
                <option value="enterprise">Enterprise</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-[#141413]">
                Correo del propietario (login)
              </label>
              <input
                type="email"
                required
                value={ownerEmail}
                onChange={e => setOwnerEmail(e.target.value)}
                placeholder="gerencia@cliente.com"
                className="w-full h-9 px-3 text-xs bg-[#FAF8F5] border border-[#D5D2C8] rounded-md"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-[#141413]">
                Contraseña inicial (mín. 8)
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={ownerPassword}
                onChange={e => setOwnerPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full h-9 px-3 text-xs bg-[#FAF8F5] border border-[#D5D2C8] rounded-md"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-[#141413]">
                Ciudad / Slug opcional
              </label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={city}
                  onChange={e => setCity(e.target.value)}
                  placeholder="Ciudad"
                  className="h-9 px-2.5 text-xs bg-[#FAF8F5] border border-[#D5D2C8] rounded-md"
                />
                <input
                  type="text"
                  value={slug}
                  onChange={e => setSlug(e.target.value)}
                  placeholder="slug-auto"
                  className="h-9 px-2.5 text-xs font-mono bg-[#FAF8F5] border border-[#D5D2C8] rounded-md"
                />
              </div>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-[#141413]">
              Descripción breve del negocio
            </label>
            <input
              type="text"
              value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder="Ej: Restaurante de parrilla y comida típica con domicilios en el norte de la ciudad."
              className="w-full h-9 px-3 text-xs bg-[#FAF8F5] border border-[#D5D2C8] rounded-md"
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowCreate(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={creating}>
              Crear negocio y agente
            </Button>
          </div>
        </form>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="w-3.5 h-3.5 text-[#8A8884] absolute left-3 top-2.5" />
          <input
            type="search"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Buscar negocio por nombre o slug..."
            className="w-full h-8 pl-8 pr-3 text-xs bg-white border border-[#D5D2C8] rounded-md"
          />
        </div>

        <select
          value={industryFilter}
          onChange={e => setIndustryFilter(e.target.value)}
          className="h-8 px-2.5 text-xs bg-white border border-[#D5D2C8] rounded-md"
        >
          <option value="all">Todas las verticales</option>
          {Object.values(INDUSTRY_DICTIONARY).map(ind => (
            <option key={ind.id} value={ind.id}>
              {ind.shortLabel}
            </option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="rounded-xl border border-[#E8E6DF] bg-white overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3 animate-pulse">
            {[1, 2, 3].map(i => (
              <div key={i} className="h-12 bg-[#F3F1EC] rounded" />
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E8E6DF] bg-[#FAF8F5] text-[11px] text-[#575653]">
                  <th className="py-2.5 px-4">Negocio</th>
                  <th className="py-2.5 px-3">Vertical</th>
                  <th className="py-2.5 px-3">Estado</th>
                  <th className="py-2.5 px-3">WhatsApp</th>
                  <th className="py-2.5 px-3 text-right">Tokens mes</th>
                  <th className="py-2.5 px-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E6DF]">
                {filtered.map(biz => {
                  const prof = getIndustryProfile(biz.industry);
                  return (
                    <tr key={biz.id} className="hover:bg-[#FAF8F5]/70">
                      <td className="py-3 px-4">
                        <p className="font-semibold text-[#141413]">{biz.name}</p>
                        <div className="flex items-center gap-2 text-[11px] font-mono text-[#8A8884]">
                          <Link
                            href={`/menu/${biz.slug}`}
                            target="_blank"
                            className="hover:text-[#0F291E] hover:underline"
                          >
                            /menu/{biz.slug}
                          </Link>
                          <span>·</span>
                          <span>{biz.planTier}</span>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-[#575653]">{prof.shortLabel}</td>
                      <td className="py-3 px-3">
                        <StatusPill
                          status={biz.status === 'active' ? 'ai_active' : 'offline'}
                          label={biz.status === 'active' ? 'Activo' : 'Suspendido'}
                        />
                      </td>
                      <td className="py-3 px-3 font-mono text-[11px] text-[#575653]">
                        {biz.whatsappConnected
                          ? biz.whatsappPhone || 'Conectado'
                          : 'Pendiente'}
                      </td>
                      <td className="py-3 px-3 text-right font-mono metric-mono">
                        <div>{biz.monthlyTokensUsed.toLocaleString('es-CO')}</div>
                        <div className="text-[10px] text-[#8A8884]">
                          ${biz.monthlyAiCostUsd.toFixed(4)} USD
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            variant="outline"
                            size="xs"
                            rightIcon={<ExternalLink className="w-3 h-3" />}
                            onClick={() => impersonateBusinessAction(biz.id)}
                          >
                            Entrar
                          </Button>
                          <Button
                            variant="ghost"
                            size="xs"
                            title={
                              biz.status === 'active' ? 'Suspender' : 'Reactivar'
                            }
                            onClick={() => handleToggleStatus(biz)}
                          >
                            {biz.status === 'active' ? (
                              <PauseCircle className="w-3.5 h-3.5 text-[#575653]" />
                            ) : (
                              <PlayCircle className="w-3.5 h-3.5 text-[#065F46]" />
                            )}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
