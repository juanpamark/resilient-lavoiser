'use client';

import React, { useState } from 'react';
import {
  MapPin,
  Phone,
  Search,
  MessageCircle,
  CheckCircle2,
  XCircle,
  Share2,
  Package,
} from 'lucide-react';
import type { PublicMenuData } from '@/lib/actions/catalog.actions';
import { getIndustryProfile } from '@/lib/industry-dictionary';

interface PublicMenuClientProps {
  menuData: PublicMenuData;
}

export default function PublicMenuClient({ menuData }: PublicMenuClientProps) {
  const { business, categories, products } = menuData;
  const profile = getIndustryProfile(business.industry);

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [copiedNotice, setCopiedNotice] = useState<boolean>(false);

  const phoneClean = (business.whatsappPhone || '').replace(/[^0-9]/g, '');

  const filteredProducts = products.filter(prod => {
    const matchesCategory =
      selectedCategory === 'all' ||
      prod.category.toLowerCase() === selectedCategory.toLowerCase();

    const q = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !q ||
      prod.name.toLowerCase().includes(q) ||
      prod.description.toLowerCase().includes(q) ||
      prod.category.toLowerCase().includes(q);

    return matchesCategory && matchesSearch;
  });

  const availableCount = products.filter(p => p.isAvailable).length;
  const addressStr = [
    business.location?.address,
    business.location?.city,
    business.location?.country,
  ]
    .filter(Boolean)
    .join(', ');

  const handleShare = async () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: `${profile.publicCatalogLabel} — ${business.name}`,
          url: window.location.href,
        });
        return;
      } catch {
        // User cancelled share sheet
      }
    }
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedNotice(true);
      setTimeout(() => setCopiedNotice(false), 2000);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#141413] flex flex-col">
      {/* Header */}
      <header className="bg-[#0C1F17] text-[#FAF8F5] border-b border-white/10">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-7 space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1.5">
              <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white">
                {business.name}
              </h1>
              {business.description && (
                <p className="text-sm text-[#E6E4DD]/80 max-w-2xl leading-relaxed">
                  {business.description}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={handleShare}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white/10 hover:bg-white/15 text-white text-xs font-medium transition-colors shrink-0 cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              {copiedNotice ? 'Enlace copiado' : 'Compartir'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#E6E4DD]/80 pt-3 border-t border-white/10">
            <span className="inline-flex items-center gap-1.5 text-emerald-300 font-medium">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span className="metric-mono">{availableCount}</span>{' '}
              {profile.itemPlural.toLowerCase()} disponibles
            </span>
            {addressStr && (
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#A7F3D0]" />
                {addressStr}
              </span>
            )}
            {business.whatsappPhone && (
              <span className="inline-flex items-center gap-1.5 font-mono metric-mono">
                <Phone className="w-3.5 h-3.5 text-[#A7F3D0]" />
                {business.whatsappPhone}
              </span>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-6 flex-1 w-full space-y-5">
        {/* Search & Categories */}
        <div className="space-y-3 sticky top-0 z-20 bg-[#FAF8F5]/95 backdrop-blur-sm py-2">
          <div className="relative">
            <Search className="w-4 h-4 text-[#8A8884] absolute left-3 top-2.5" />
            <input
              type="search"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder={`Buscar ${profile.itemPlural.toLowerCase()} por nombre o descripción...`}
              className="w-full h-9 pl-9 pr-3 rounded-lg border border-[#D5D2C8] bg-white text-sm text-[#141413] placeholder:text-[#8A8884] focus:outline-none focus:border-[#0F291E]"
            />
          </div>

          {categories.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setSelectedCategory('all')}
                className={[
                  'px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer',
                  selectedCategory === 'all'
                    ? 'bg-[#0F291E] text-white'
                    : 'bg-white text-[#575653] border border-[#E8E6DF] hover:text-[#141413]',
                ].join(' ')}
              >
                Todos ({products.length})
              </button>
              {categories.map(cat => {
                const isSelected = selectedCategory.toLowerCase() === cat.toLowerCase();
                const count = products.filter(
                  p => p.category.toLowerCase() === cat.toLowerCase()
                ).length;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={[
                      'px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer',
                      isSelected
                        ? 'bg-[#0F291E] text-white'
                        : 'bg-white text-[#575653] border border-[#E8E6DF] hover:text-[#141413]',
                    ].join(' ')}
                  >
                    {cat} ({count})
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Product List */}
        {filteredProducts.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {filteredProducts.map(prod => {
              const orderMessage = encodeURIComponent(
                `Hola ${business.name}, quisiera consultar por: ${prod.name} ($${Number(
                  prod.price
                ).toLocaleString('es-CO')} COP).`
              );
              const waOrderUrl = phoneClean
                ? `https://wa.me/${phoneClean}?text=${orderMessage}`
                : null;

              return (
                <article
                  key={prod.id}
                  className={[
                    'rounded-xl border p-4 bg-white flex flex-col justify-between transition-colors',
                    prod.isAvailable
                      ? 'border-[#E8E6DF] hover:border-[#D5D2C8]'
                      : 'border-[#E8E6DF] bg-[#F3F1EC]/70 opacity-75',
                  ].join(' ')}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="text-[11px] font-medium text-[#575653]">
                        {prod.category}
                      </span>
                      {prod.isAvailable ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#065F46] bg-[#ECFDF5] border border-[#A7F3D0] px-2 py-0.5 rounded-md">
                          <CheckCircle2 className="w-3 h-3" /> Disponible
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#9A3412] bg-[#FFF7ED] border border-[#FED7AA] px-2 py-0.5 rounded-md">
                          <XCircle className="w-3 h-3" /> Agotado
                        </span>
                      )}
                    </div>

                    <h2
                      className={[
                        'text-base font-semibold tracking-tight',
                        prod.isAvailable
                          ? 'text-[#141413]'
                          : 'text-[#8A8884] line-through',
                      ].join(' ')}
                    >
                      {prod.name}
                    </h2>

                    {prod.description && (
                      <p className="text-xs text-[#575653] mt-1 leading-relaxed">
                        {prod.description}
                      </p>
                    )}
                  </div>

                  <div className="mt-4 pt-3 border-t border-[#E8E6DF] flex items-center justify-between gap-3">
                    <span className="text-base font-semibold metric-mono text-[#141413]">
                      ${Number(prod.price || 0).toLocaleString('es-CO')}{' '}
                      <span className="text-[11px] font-normal text-[#8A8884]">COP</span>
                    </span>

                    {prod.isAvailable && waOrderUrl ? (
                      <a
                        href={waOrderUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#0F291E] hover:bg-[#163829] text-white font-medium text-xs transition-colors"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        Consultar por WhatsApp
                      </a>
                    ) : !prod.isAvailable ? (
                      <span className="text-xs text-[#8A8884]">No disponible hoy</span>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="text-center py-14 border border-[#E8E6DF] rounded-xl bg-white p-8">
            <Package className="w-8 h-8 text-[#8A8884] mx-auto mb-3" />
            <h2 className="text-sm font-semibold text-[#141413]">
              {products.length === 0
                ? 'Este catálogo aún no tiene elementos publicados'
                : 'No encontramos resultados para tu búsqueda'}
            </h2>
            <p className="text-xs text-[#575653] mt-1">
              {products.length === 0
                ? 'Vuelve pronto o contáctanos directamente por WhatsApp.'
                : 'Prueba con otro término o selecciona todas las categorías.'}
            </p>
          </div>
        )}
      </main>

      {phoneClean && (
        <div className="fixed bottom-5 right-5 z-30">
          <a
            href={`https://wa.me/${phoneClean}?text=${encodeURIComponent(
              `Hola ${business.name}, estoy viendo su ${profile.publicCatalogLabel.toLowerCase()} y necesito información.`
            )}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#0F291E] hover:bg-[#163829] text-white font-medium text-xs shadow-lg transition-colors"
          >
            <MessageCircle className="w-4 h-4 text-[#10B981]" />
            Escribir por WhatsApp
          </a>
        </div>
      )}

      <footer className="border-t border-[#E8E6DF] bg-white py-5 px-4 text-xs text-[#8A8884]">
        <div className="max-w-4xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>
            © {new Date().getFullYear()} {business.name}
          </span>
          <span>Catálogo en vivo gestionado con Agilizio</span>
        </div>
      </footer>
    </div>
  );
}
