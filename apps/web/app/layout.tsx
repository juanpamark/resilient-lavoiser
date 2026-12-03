import type { Metadata } from 'next';
import React from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: 'Agilizio — Agentes de IA Operativos para WhatsApp',
  description:
    'Plataforma multi-industria de agentes conversacionales de IA conectados a WhatsApp Cloud API, catálogo en vivo, pedidos y agendamiento.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es">
      <body className="min-h-screen bg-[#FAF8F5] text-[#141413] antialiased">
        {children}
      </body>
    </html>
  );
}
