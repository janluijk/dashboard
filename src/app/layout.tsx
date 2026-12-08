import type { Metadata, Viewport } from 'next';
import { STIX_Two_Text, IBM_Plex_Mono, Instrument_Sans } from 'next/font/google';
import './globals.css';

const serif = STIX_Two_Text({ variable: '--font-serif', subsets: ['latin'] });
const mono = IBM_Plex_Mono({ variable: '--font-mono', weight: ['400', '600'], subsets: ['latin'] });
const sans = Instrument_Sans({ variable: '--font-sans', subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'Hub',
  description: 'Kleine projecten, één plek.',
};

export const viewport: Viewport = {
  themeColor: '#111111',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="nl" className={`${serif.variable} ${mono.variable} ${sans.variable} h-full antialiased`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
