import type { Metadata, Viewport } from 'next';
import { Young_Serif, Overpass_Mono } from 'next/font/google';
import './globals.css';

const serif = Young_Serif({ variable: '--font-serif', weight: '400', subsets: ['latin'] });
const mono = Overpass_Mono({ variable: '--font-mono', subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'Hub',
  description: 'Kleine projecten, één plek.',
};

export const viewport: Viewport = {
  themeColor: '#ebe2cc',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="nl" className={`${serif.variable} ${mono.variable} h-full antialiased`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
