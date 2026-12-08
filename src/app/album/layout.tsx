import type { Metadata } from 'next';
import { Instrument_Sans } from 'next/font/google';
import './album.css';

const sans = Instrument_Sans({ variable: '--font-sans', subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'Album van de week',
};

export default function AlbumLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <div className={`aotw ${sans.variable} min-h-screen overflow-x-hidden`}>{children}</div>;
}
