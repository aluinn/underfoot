import type { Metadata, Viewport } from 'next';
import { Archivo } from 'next/font/google';
import './globals.css';

const archivo = Archivo({ subsets: ['latin', 'latin-ext'], axes: ['wdth'], variable: '--archivo', display: 'swap' });

export const metadata: Metadata = {
  title: 'Underfoot',
  description: 'See what is beneath you, and what this place looked like long ago.',
  referrer: 'strict-origin-when-cross-origin',
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#0b0908' };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en-GB" className={archivo.variable}><body>{children}</body></html>;
}
