import React from 'react';
import { redirect } from 'next/navigation';
import { getBusinessShellAction } from '@/lib/actions/dashboard.actions';
import BusinessShell from './business-shell';

export const dynamic = 'force-dynamic';

export default async function BusinessLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const res = await getBusinessShellAction();

  if (!res.success || !res.data) {
    redirect('/login');
  }

  return <BusinessShell shell={res.data}>{children}</BusinessShell>;
}
