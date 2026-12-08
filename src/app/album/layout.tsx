import type { Metadata } from 'next';
import './album.css';

export const metadata: Metadata = {
  title: 'Album van de week',
};

export default function AlbumLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <div className="aotw min-h-screen overflow-x-hidden">{children}</div>;
}
