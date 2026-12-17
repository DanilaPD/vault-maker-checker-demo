import './globals.css';
import type { Metadata, Viewport } from 'next';

export const metadata: Metadata = { title: 'Vault Mobile Demo', description: 'Maker-Checker demo', manifest: '/manifest.json' };
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#2B1D14' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (<html lang="en"><body>{children}</body></html>);
}
