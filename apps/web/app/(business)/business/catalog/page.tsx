'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  Plus,
  Search,
  ExternalLink,
  Pencil,
  Trash2,
  Upload,
  Package,
  X,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import {
  getProductsAction,
  createProductAction,
  updateProductAction,
  toggleProductAvailabilityAction,
  deleteProductAction,
  bulkImportProductsAction,
  type CatalogProduct,
} from '@/lib/actions/catalog.actions';
import { getIndustryProfile } from '@/lib/industry-dictionary';
import type { IndustryType } from '@platform/core';

export default function BusinessCatalogPage() {
  const [products, setProducts] = React.useState<CatalogProduct[]>([]);
  const [businessSlug, setBusinessSlug] = React.useState<string>('');
  const [industry, setIndustry] = React.useState<IndustryType>('food_and_beverage');
  const [loading, setLoading] = React.useState<boolean>(true);
  const [searchQuery, setSearchQuery] = React.useState<string>('');
  const [categoryFilter, setCategoryFilter] = React.useState<string>('all');
  const [availabilityFilter, setAvailabilityFilter] = React.useState<
    'all' | 'available' | 'sold_out'
  >('all');

  // Form state (inline collapsible editor, no noisy modal unless needed)
  const [showEditor, setShowEditor] = React.useState<boolean>(false);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [formName, setFormName] = React.useState('');
  const [formSku, setFormSku] = React.useState('');
  const [formCategory, setFormCategory] = React.useState('');
  const [formPrice, setFormPrice] = React.useState('');
  const [formDescription, setFormDescription] = React.useState('');
  const [saving, setSaving] = React.useState(false);

  // CSV Import panel
  const [showCsvImport, setShowCsvImport] = React.useState(false);
  const [csvText, setCsvText] = React.useState('');
  const [importing, setImporting] = React.useState(false);

  const [notice, setNotice] = React.useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const loadProducts = React.useCallback(async () => {
    setLoading(true);
    const res = await getProductsAction();
    if (res.success && res.data) {
      setProducts(res.data);
      if (res.businessSlug) setBusinessSlug(res.businessSlug);
      if (res.industry) setIndustry(res.industry);
    } else if (res.error) {
      setNotice({ type: 'error', text: res.error });
    }
    setLoading(false);
  }, []);

  React.useEffect(() => {
    void loadProducts();
  }, [loadProducts]);

  const profile = getIndustryProfile(industry);

  const categories = React.useMemo(() => {
    const fromDb = products.map(p => p.category).filter(Boolean);
    return Array.from(new Set([...fromDb, ...profile.defaultCategories]));
  }, [products, profile.defaultCategories]);

  const filteredProducts = React.useMemo(() => {
    return products.filter(p => {
      if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
      if (availabilityFilter === 'available' && !p.isAvailable) return false;
      if (availabilityFilter === 'sold_out' && p.isAvailable) return false;
      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [products, categoryFilter, availabilityFilter, searchQuery]);

  const openCreateForm = () => {
    setEditingId(null);
    setFormName('');
    setFormSku('');
    setFormCategory(profile.defaultCategories[0] || 'General');
    setFormPrice('');
    setFormDescription('');
    setShowEditor(true);
    setShowCsvImport(false);
  };

  const openEditForm = (product: CatalogProduct) => {
    setEditingId(product.id);
    setFormName(product.name);
    setFormSku(product.sku);
    setFormCategory(product.category);
    setFormPrice(String(product.price));
    setFormDescription(product.description);
    setShowEditor(true);
    setShowCsvImport(false);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) return;
    setSaving(true);
    setNotice(null);

    const payload = {
      name: formName.trim(),
      sku: formSku.trim() || undefined,
      category: formCategory.trim() || 'General',
      price: Number(formPrice) || 0,
      description: formDescription.trim(),
    };

    const res = editingId
      ? await updateProductAction(editingId, payload)
      : await createProductAction(payload);

    if (res.success && res.data) {
      if (editingId) {
        setProducts(prev => prev.map(p => (p.id === editingId ? res.data! : p)));
        setNotice({ type: 'success', text: `"${res.data.name}" actualizado.` });
      } else {
        setProducts(prev => [...prev, res.data!]);
        setNotice({ type: 'success', text: `"${res.data.name}" agregado al catálogo.` });
      }
      setShowEditor(false);
    } else {
      setNotice({ type: 'error', text: res.error || 'Error guardando ítem.' });
    }
    setSaving(false);
  };

  const handleToggleAvailability = async (product: CatalogProduct, nextVal: boolean) => {
    setProducts(prev =>
      prev.map(p => (p.id === product.id ? { ...p, isAvailable: nextVal } : p))
    );
    const res = await toggleProductAvailabilityAction(product.id, nextVal);
    if (!res.success) {
      setProducts(prev =>
        prev.map(p => (p.id === product.id ? { ...p, isAvailable: !nextVal } : p))
      );
      setNotice({ type: 'error', text: res.error || 'Error cambiando disponibilidad.' });
    }
  };

  const handleDelete = async (product: CatalogProduct) => {
    const res = await deleteProductAction(product.id);
    if (res.success) {
      setProducts(prev => prev.filter(p => p.id !== product.id));
      setNotice({ type: 'success', text: `"${product.name}" eliminado.` });
    } else {
      setNotice({ type: 'error', text: res.error || 'Error eliminando producto.' });
    }
  };

  const handleCsvImport = async (e: React.FormEvent) => {
    e.preventDefault();
    const lines = csvText
      .split(/\r?\n/)
      .map(l => l.trim())
      .filter(Boolean);

    const parsed = lines
      .map(line => {
        const parts = line.split(/[,;]/).map(s => s.trim());
        const name = parts[0] || '';
        const category = parts[1] || profile.defaultCategories[0] || 'General';
        const price = Number((parts[2] || '0').replace(/[^0-9.]/g, '')) || 0;
        const description = parts.slice(3).join(', ');
        return { name, category, price, description };
      })
      .filter(
        r => r.name.length > 0 && r.name.toLowerCase() !== 'nombre'
      );

    if (parsed.length === 0) {
      setNotice({
        type: 'error',
        text: 'Formato esperado por línea: Nombre, Categoría, Precio, Descripción',
      });
      return;
    }

    setImporting(true);
    const res = await bulkImportProductsAction(parsed);
    if (res.success) {
      setCsvText('');
      setShowCsvImport(false);
      await loadProducts();
      setNotice({
        type: 'success',
        text: `${res.data?.insertedCount || parsed.length} elementos importados al catálogo.`,
      });
    } else {
      setNotice({ type: 'error', text: res.error || 'Error importando CSV.' });
    }
    setImporting(false);
  };

  const availableCount = products.filter(p => p.isAvailable).length;
  const soldOutCount = products.length - availableCount;

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#141413]">
            {profile.catalogNavLabel}
          </h1>
          <p className="text-xs text-[#575653] mt-0.5">
            Fuente oficial de precios y disponibilidad que consulta tu agente IA en cada conversación.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {businessSlug && (
            <Link
              href={`/menu/${businessSlug}`}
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
          )}
          <Button
            variant="outline"
            size="sm"
            leftIcon={<Upload className="w-3.5 h-3.5" />}
            onClick={() => {
              setShowCsvImport(v => !v);
              setShowEditor(false);
            }}
          >
            Importar CSV
          </Button>
          <Button
            variant="primary"
            size="sm"
            leftIcon={<Plus className="w-3.5 h-3.5" />}
            onClick={openCreateForm}
          >
            Nuevo {profile.itemSingular.toLowerCase()}
          </Button>
        </div>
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
            className="cursor-pointer opacity-70 hover:opacity-100"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Inline Editor */}
      {showEditor && (
        <form
          onSubmit={handleSaveProduct}
          className="rounded-xl border border-[#D5D2C8] bg-white p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#141413]">
              {editingId
                ? `Editar ${profile.itemSingular.toLowerCase()}`
                : `Agregar ${profile.itemSingular.toLowerCase()}`}
            </h2>
            <button
              type="button"
              onClick={() => setShowEditor(false)}
              className="text-[#8A8884] hover:text-[#141413] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="space-y-1 sm:col-span-2">
              <label className="text-xs font-medium text-[#141413]">Nombre</label>
              <input
                type="text"
                required
                value={formName}
                onChange={e => setFormName(e.target.value)}
                placeholder={`Nombre del ${profile.itemSingular.toLowerCase()}`}
                className="w-full h-9 px-3 text-xs bg-[#FAF8F5] border border-[#D5D2C8] rounded-md focus:bg-white focus:border-[#0F291E] focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-[#141413]">Categoría</label>
              <input
                type="text"
                list="catalog-categories"
                value={formCategory}
                onChange={e => setFormCategory(e.target.value)}
                className="w-full h-9 px-3 text-xs bg-[#FAF8F5] border border-[#D5D2C8] rounded-md focus:bg-white focus:border-[#0F291E] focus:outline-none"
              />
              <datalist id="catalog-categories">
                {categories.map(cat => (
                  <option key={cat} value={cat} />
                ))}
              </datalist>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-[#141413]">
                Precio oficial (COP)
              </label>
              <input
                type="number"
                min="0"
                required
                value={formPrice}
                onChange={e => setFormPrice(e.target.value)}
                className="w-full h-9 px-3 text-xs bg-[#FAF8F5] border border-[#D5D2C8] rounded-md font-mono metric-mono focus:bg-white focus:border-[#0F291E] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-[1fr_180px] gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-[#141413]">
                Descripción (ingredientes, duración o detalles)
              </label>
              <input
                type="text"
                value={formDescription}
                onChange={e => setFormDescription(e.target.value)}
                placeholder="Detalle útil para clientes y para el agente IA"
                className="w-full h-9 px-3 text-xs bg-[#FAF8F5] border border-[#D5D2C8] rounded-md focus:bg-white focus:border-[#0F291E] focus:outline-none"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-[#141413]">SKU (opcional)</label>
              <input
                type="text"
                value={formSku}
                onChange={e => setFormSku(e.target.value)}
                placeholder="Auto"
                className="w-full h-9 px-3 text-xs bg-[#FAF8F5] border border-[#D5D2C8] rounded-md font-mono"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowEditor(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={saving}>
              {editingId ? 'Guardar cambios' : 'Crear en catálogo'}
            </Button>
          </div>
        </form>
      )}

      {/* Inline CSV Import */}
      {showCsvImport && (
        <form
          onSubmit={handleCsvImport}
          className="rounded-xl border border-[#D5D2C8] bg-white p-5 space-y-3"
        >
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[#141413]">
                Importación masiva (CSV / texto)
              </h2>
              <p className="text-xs text-[#575653]">
                Una línea por producto: <code className="font-mono">Nombre, Categoría, Precio, Descripción</code>
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowCsvImport(false)}
              className="text-[#8A8884] hover:text-[#141413] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <textarea
            rows={5}
            value={csvText}
            onChange={e => setCsvText(e.target.value)}
            placeholder={
              'Limonada Natural, Bebidas, 8000, Limonada fresca recién exprimida\nBandeja Especial, Platos Fuertes, 38000, Incluye bebida del día'
            }
            className="w-full p-3 text-xs font-mono bg-[#FAF8F5] border border-[#D5D2C8] rounded-md focus:bg-white focus:border-[#0F291E] focus:outline-none"
          />

          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowCsvImport(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={importing}>
              Importar líneas
            </Button>
          </div>
        </form>
      )}

      {/* Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="w-3.5 h-3.5 text-[#8A8884] absolute left-3 top-2.5" />
            <input
              type="search"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder={`Buscar ${profile.itemPlural.toLowerCase()}...`}
              className="w-full h-8 pl-8 pr-3 text-xs bg-white border border-[#D5D2C8] rounded-md focus:outline-none focus:border-[#0F291E]"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={e => setCategoryFilter(e.target.value)}
            className="h-8 px-2.5 text-xs bg-white border border-[#D5D2C8] rounded-md text-[#141413]"
          >
            <option value="all">Todas las categorías</option>
            {Array.from(new Set(products.map(p => p.category))).map(cat => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <div className="inline-flex p-0.5 bg-[#F3F1EC] rounded-md border border-[#E8E6DF] text-xs">
            {[
              { id: 'all', label: `Todos (${products.length})` },
              { id: 'available', label: `Disponibles (${availableCount})` },
              { id: 'sold_out', label: `Agotados (${soldOutCount})` },
            ].map(opt => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setAvailabilityFilter(opt.id as any)}
                className={[
                  'px-2.5 py-1 rounded text-[11px] font-medium transition-colors cursor-pointer',
                  availabilityFilter === opt.id
                    ? 'bg-white text-[#141413] shadow-2xs'
                    : 'text-[#575653]',
                ].join(' ')}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-xl border border-[#E8E6DF] bg-white overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3 animate-pulse">
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="h-10 bg-[#F3F1EC] rounded" />
            ))}
          </div>
        ) : filteredProducts.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E8E6DF] bg-[#FAF8F5] text-[11px] font-medium text-[#575653]">
                  <th className="py-2.5 px-4">{profile.itemSingular}</th>
                  <th className="py-2.5 px-3">Categoría</th>
                  <th className="py-2.5 px-3 text-right">Precio</th>
                  <th className="py-2.5 px-3 text-center">Disponible hoy</th>
                  <th className="py-2.5 px-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E6DF] text-xs">
                {filteredProducts.map(product => (
                  <tr
                    key={product.id}
                    className="hover:bg-[#FAF8F5]/70 transition-colors"
                  >
                    <td className="py-3 px-4 max-w-md">
                      <div className="flex items-center gap-2">
                        <span
                          className={[
                            'font-medium',
                            product.isAvailable
                              ? 'text-[#141413]'
                              : 'text-[#8A8884] line-through',
                          ].join(' ')}
                        >
                          {product.name}
                        </span>
                        <span className="text-[10px] font-mono text-[#8A8884]">
                          {product.sku}
                        </span>
                      </div>
                      {product.description && (
                        <p className="text-[11px] text-[#575653] line-clamp-1 mt-0.5">
                          {product.description}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-3">
                      <span className="inline-flex px-2 py-0.5 rounded bg-[#F3F1EC] text-[11px] text-[#575653]">
                        {product.category}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right font-mono metric-mono font-semibold text-[#141413]">
                      ${product.price.toLocaleString('es-CO')}
                    </td>
                    <td className="py-3 px-3 text-center">
                      <div className="inline-flex items-center gap-2">
                        <Switch
                          size="sm"
                          checked={product.isAvailable}
                          onCheckedChange={val =>
                            handleToggleAvailability(product, val)
                          }
                        />
                        <span
                          className={[
                            'text-[11px] font-medium w-16 text-left',
                            product.isAvailable
                              ? 'text-[#065F46]'
                              : 'text-[#9A3412]',
                          ].join(' ')}
                        >
                          {product.isAvailable ? 'Activo' : 'Agotado'}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditForm(product)}
                          className="p-1.5 rounded text-[#575653] hover:text-[#141413] hover:bg-[#F3F1EC] cursor-pointer"
                          title="Editar"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(product)}
                          className="p-1.5 rounded text-[#575653] hover:text-red-700 hover:bg-red-50 cursor-pointer"
                          title="Eliminar"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="py-14 text-center space-y-3 px-4">
            <Package className="w-8 h-8 text-[#8A8884] mx-auto" />
            <div>
              <p className="text-sm font-semibold text-[#141413]">
                {products.length === 0
                  ? `Tu catálogo aún no tiene ${profile.itemPlural.toLowerCase()}`
                  : 'Ningún elemento coincide con el filtro actual'}
              </p>
              <p className="text-xs text-[#575653] mt-1">
                {products.length === 0
                  ? 'Agrega tus primeros ítems o impórtalos por CSV para que tu agente cotice con precios exactos.'
                  : 'Prueba limpiando el buscador o seleccionando todas las categorías.'}
              </p>
            </div>
            {products.length === 0 && (
              <Button variant="primary" size="sm" onClick={openCreateForm}>
                Agregar primer {profile.itemSingular.toLowerCase()}
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
