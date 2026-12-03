'use server';

import { revalidatePath } from 'next/cache';
import { requireTenantContext } from '../supabase/auth-context';
import { createAdminClient } from '../supabase/admin';
import type { IndustryType } from '@platform/core';

export interface CatalogProduct {
  id: string;
  name: string;
  sku: string;
  category: string;
  price: number;
  description: string;
  isAvailable: boolean;
}

export interface PublicMenuData {
  business: {
    id: string;
    name: string;
    slug: string;
    industry: IndustryType;
    description: string;
    whatsappPhone?: string | null;
    location?: {
      address?: string;
      city?: string;
      country?: string;
      phone?: string;
    };
    business_hours?: Record<string, unknown>;
  };
  categories: string[];
  products: CatalogProduct[];
}

export interface ActionResult<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}

export async function getProductsAction(): Promise<
  ActionResult<CatalogProduct[]> & {
    businessSlug?: string;
    businessName?: string;
    industry?: IndustryType;
  }
> {
  try {
    const ctx = await requireTenantContext();

    const { data: dbProducts, error } = await ctx.db
      .from('products')
      .select('id, name, category, price, description, is_active, is_available, metadata')
      .eq('business_id', ctx.businessId)
      .eq('is_active', true)
      .order('category', { ascending: true })
      .order('name', { ascending: true });

    if (error) {
      return { success: false, error: error.message };
    }

    const formatted: CatalogProduct[] = (dbProducts || []).map((p: any) => ({
      id: p.id,
      name: p.name,
      sku: p.metadata?.sku || `SKU-${p.id.substring(0, 6).toUpperCase()}`,
      category: p.category || 'General',
      price: Number(p.price) || 0,
      description: p.description || '',
      isAvailable: p.is_available !== undefined ? Boolean(p.is_available) : true,
    }));

    return {
      success: true,
      data: formatted,
      businessSlug: ctx.businessSlug,
      businessName: ctx.businessName,
      industry: ctx.industry,
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error al obtener el catálogo';
    return { success: false, error: message };
  }
}

export async function createProductAction(input: {
  name: string;
  sku?: string;
  category: string;
  price: number;
  description: string;
}): Promise<ActionResult<CatalogProduct>> {
  try {
    const ctx = await requireTenantContext();

    if (!input.name || !input.name.trim()) {
      return { success: false, error: 'El nombre del ítem es obligatorio.' };
    }

    const sku = input.sku?.trim() || `SKU-${Date.now().toString().slice(-6)}`;

    const { data: inserted, error } = await ctx.db
      .from('products')
      .insert({
        business_id: ctx.businessId,
        name: input.name.trim(),
        category: input.category?.trim() || 'General',
        price: Math.max(0, Number(input.price) || 0),
        description: input.description?.trim() || '',
        is_active: true,
        is_available: true,
        metadata: { sku },
      })
      .select('id, name, category, price, description, is_available, metadata')
      .single();

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath('/business/catalog');
    revalidatePath('/business/orders');
    revalidatePath('/business/agent');
    revalidatePath(`/menu/${ctx.businessSlug}`);

    return {
      success: true,
      data: {
        id: inserted.id,
        name: inserted.name,
        sku: inserted.metadata?.sku || sku,
        category: inserted.category || 'General',
        price: Number(inserted.price),
        description: inserted.description || '',
        isAvailable: Boolean(inserted.is_available),
      },
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error al crear el ítem';
    return { success: false, error: message };
  }
}

export async function bulkImportProductsAction(
  rows: Array<{
    name: string;
    category?: string;
    price: number;
    description?: string;
    sku?: string;
  }>
): Promise<ActionResult<{ insertedCount: number }>> {
  try {
    const ctx = await requireTenantContext();
    const validRows = rows
      .filter(r => r.name && r.name.trim().length > 0)
      .slice(0, 250)
      .map((r, idx) => ({
        business_id: ctx.businessId,
        name: r.name.trim(),
        category: r.category?.trim() || 'General',
        price: Math.max(0, Number(r.price) || 0),
        description: r.description?.trim() || '',
        is_active: true,
        is_available: true,
        metadata: {
          sku: r.sku?.trim() || `IMP-${Date.now().toString().slice(-4)}-${idx + 1}`,
        },
      }));

    if (validRows.length === 0) {
      return { success: false, error: 'No se encontraron filas válidas para importar.' };
    }

    const { error } = await ctx.db.from('products').insert(validRows);
    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath('/business/catalog');
    revalidatePath(`/menu/${ctx.businessSlug}`);
    return { success: true, data: { insertedCount: validRows.length } };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Error importando productos',
    };
  }
}

export async function updateProductAction(
  productId: string,
  input: {
    name: string;
    price: number;
    category: string;
    description: string;
    sku?: string;
    isAvailable?: boolean;
  }
): Promise<ActionResult<CatalogProduct>> {
  try {
    const ctx = await requireTenantContext();

    if (!input.name || !input.name.trim()) {
      return { success: false, error: 'El nombre es obligatorio.' };
    }

    const updatePayload: Record<string, unknown> = {
      name: input.name.trim(),
      category: input.category?.trim() || 'General',
      price: Math.max(0, Number(input.price) || 0),
      description: input.description?.trim() || '',
    };

    if (input.isAvailable !== undefined) {
      updatePayload.is_available = input.isAvailable;
    }

    if (input.sku) {
      updatePayload.metadata = { sku: input.sku.trim() };
    }

    const { data: updated, error } = await ctx.db
      .from('products')
      .update(updatePayload)
      .eq('id', productId)
      .eq('business_id', ctx.businessId)
      .select('id, name, category, price, description, is_available, metadata')
      .single();

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath('/business/catalog');
    revalidatePath('/business/orders');
    revalidatePath(`/menu/${ctx.businessSlug}`);

    return {
      success: true,
      data: {
        id: updated.id,
        name: updated.name,
        sku: updated.metadata?.sku || input.sku || `SKU-${updated.id.substring(0, 6).toUpperCase()}`,
        category: updated.category || 'General',
        price: Number(updated.price),
        description: updated.description || '',
        isAvailable: Boolean(updated.is_available),
      },
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error al actualizar el ítem';
    return { success: false, error: message };
  }
}

export async function toggleProductAvailabilityAction(
  productId: string,
  isAvailable: boolean
): Promise<ActionResult> {
  try {
    const ctx = await requireTenantContext();

    // Keep `is_active: true` so sold-out (86) items remain visible in catalog & AI stock checks!
    const { error } = await ctx.db
      .from('products')
      .update({ is_available: isAvailable })
      .eq('id', productId)
      .eq('business_id', ctx.businessId);

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath('/business/catalog');
    revalidatePath('/business/orders');
    revalidatePath('/business/agent');
    revalidatePath(`/menu/${ctx.businessSlug}`);
    return { success: true };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error al actualizar disponibilidad';
    return { success: false, error: message };
  }
}

export async function deleteProductAction(productId: string): Promise<ActionResult> {
  try {
    const ctx = await requireTenantContext();

    const { error } = await ctx.db
      .from('products')
      .delete()
      .eq('id', productId)
      .eq('business_id', ctx.businessId);

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath('/business/catalog');
    revalidatePath('/business/orders');
    revalidatePath(`/menu/${ctx.businessSlug}`);
    return { success: true };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error al eliminar el ítem';
    return { success: false, error: message };
  }
}

/**
 * Public catalog/menu loader by tenant `slug` (or UUID).
 * Strictly multi-tenant: returns `NOT_FOUND` if the slug does not match an active business.
 */
export async function getPublicMenuAction(
  slugOrId: string
): Promise<ActionResult<PublicMenuData>> {
  try {
    const cleanSlug = (slugOrId || '').trim().toLowerCase();
    if (!cleanSlug) {
      return { success: false, error: 'NOT_FOUND' };
    }

    const admin = createAdminClient();
    const isUuid =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        cleanSlug
      );

    const query = admin
      .from('businesses')
      .select('id, name, slug, industry, status, description, location, business_hours');

    const { data: biz, error: bizError } = isUuid
      ? await query.eq('id', cleanSlug).maybeSingle()
      : await query.eq('slug', cleanSlug).maybeSingle();

    if (bizError || !biz || biz.status !== 'active') {
      return { success: false, error: 'NOT_FOUND' };
    }

    // Fetch active WhatsApp channel phone if connected
    const { data: waConn } = await admin
      .from('channel_connections')
      .select('phone_number')
      .eq('business_id', biz.id)
      .eq('channel_type', 'whatsapp')
      .eq('is_active', true)
      .limit(1)
      .maybeSingle();

    const { data: dbProducts, error: prodError } = await admin
      .from('products')
      .select('id, name, category, price, description, is_available, metadata')
      .eq('business_id', biz.id)
      .eq('is_active', true)
      .order('category', { ascending: true })
      .order('name', { ascending: true });

    if (prodError) {
      return { success: false, error: prodError.message };
    }

    const products: CatalogProduct[] = (dbProducts || []).map((p: any) => ({
      id: p.id,
      name: p.name,
      sku: p.metadata?.sku || `SKU-${p.id.substring(0, 6).toUpperCase()}`,
      category: p.category || 'General',
      price: Number(p.price) || 0,
      description: p.description || '',
      isAvailable: Boolean(p.is_available),
    }));

    const categories = Array.from(new Set(products.map(p => p.category)));
    const locationObj = (biz.location as Record<string, any> | null) || {};
    const whatsappPhone = waConn?.phone_number || locationObj.phone || null;

    return {
      success: true,
      data: {
        business: {
          id: biz.id,
          name: biz.name,
          slug: biz.slug,
          industry: (biz.industry as IndustryType) || 'food_and_beverage',
          description: biz.description || '',
          whatsappPhone,
          location: locationObj,
          business_hours: (biz.business_hours as Record<string, unknown>) || {},
        },
        categories,
        products,
      },
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error al cargar el catálogo público';
    return { success: false, error: message };
  }
}
