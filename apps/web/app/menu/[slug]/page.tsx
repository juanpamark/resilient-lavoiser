import React from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getPublicMenuAction } from '@/lib/actions/catalog.actions';
import { getIndustryProfile } from '@/lib/industry-dictionary';
import PublicMenuClient from './public-menu-client';

export const dynamic = 'force-dynamic';

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const res = await getPublicMenuAction(slug);

  if (!res.success || !res.data) {
    return {
      title: 'Catálogo no encontrado — Agilizio',
    };
  }

  const profile = getIndustryProfile(res.data.business.industry);
  return {
    title: `${profile.publicCatalogLabel} — ${res.data.business.name}`,
    description:
      res.data.business.description ||
      `Consulta disponibilidad y precios actualizados de ${res.data.business.name}.`,
  };
}

export default async function PublicMenuPage({ params }: PageProps) {
  const { slug } = await params;
  const res = await getPublicMenuAction(slug);

  if (!res.success || !res.data) {
    notFound();
  }

  return <PublicMenuClient menuData={res.data} />;
}
