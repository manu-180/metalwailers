import type { Metadata, Viewport } from 'next';
import { Archivo, Geist, Geist_Mono } from 'next/font/google';
import type { ReactNode } from 'react';
import './globals.css';

const titulo = Archivo({ variable: '--f-titulo', subsets: ['latin'], axes: ['wdth'], display: 'swap' });
const texto = Geist({ variable: '--f-texto', subsets: ['latin'], display: 'swap' });
const mono = Geist_Mono({ variable: '--f-mono', subsets: ['latin'], display: 'swap' });

export const metadata: Metadata = {
  metadataBase: new URL('https://crm.metalwailers.com'),
  title: 'Pedidos · Metalwailers',
  description: 'Los pedidos del taller de Metalwailers: qué hay que hacer hoy, qué está frenado y qué falta cobrar.',
  applicationName: 'Pedidos MW',
  robots: { index: false, follow: false },
  openGraph: { type: 'website', locale: 'es_AR', url: '/', siteName: 'Metalwailers', title: 'Pedidos · Metalwailers', description: 'Qué hay que hacer hoy, qué está frenado y qué falta cobrar.' },
  twitter: { card: 'summary_large_image' },
  appleWebApp: { capable: true, title: 'Pedidos MW', statusBarStyle: 'black-translucent' },
};

export const viewport: Viewport = {
  themeColor: '#0e0e10',
  colorScheme: 'light',
  viewportFit: 'cover',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es" data-scroll-behavior="smooth" className={`${titulo.variable} ${texto.variable} ${mono.variable}`}>
      <body className="antialiased">{children}</body>
    </html>
  );
}
