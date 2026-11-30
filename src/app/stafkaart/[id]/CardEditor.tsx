'use client';

import Image from 'next/image';
import { useEffect, useState } from 'react';

type Props = {
  activityId: string;
  initialTitle: string;
  fileName: string;
};

function imageUrl(activityId: string, title: string): string {
  return `/stafkaart/${activityId}/image?title=${encodeURIComponent(title)}`;
}

export function CardEditor({ activityId, initialTitle, fileName }: Props) {
  const [title, setTitle] = useState(initialTitle);
  const [renderedTitle, setRenderedTitle] = useState(initialTitle);
  const [file, setFile] = useState<File | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setRenderedTitle(title), 600);
    return () => clearTimeout(timer);
  }, [title]);

  const src = imageUrl(activityId, renderedTitle);

  async function prepareFile() {
    const blob = await fetch(src).then((r) => r.blob());
    setFile(new File([blob], fileName, { type: 'image/png' }));
  }

  function share() {
    const isReady = !!file;
    if (!isReady) {
      return;
    }
    const canShareFile = typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] });
    if (!canShareFile) {
      const link = document.createElement('a');
      link.href = URL.createObjectURL(file);
      link.download = fileName;
      link.click();
      return;
    }
    navigator.share({ files: [file] }).catch(() => null);
  }

  return (
    <div className="mt-5">
      <label className="tracked block text-xs font-bold" htmlFor="title">
        Titel
      </label>
      <input
        id="title"
        value={title}
        onChange={(e) => {
          setTitle(e.target.value);
          setFile(null);
        }}
        className="mt-2 w-full border-2 border-forest bg-sand px-3 py-2 font-serif text-2xl outline-none focus:border-trail"
      />
      <div className="relative mt-5 border-2 border-forest bg-sand-deep">
        <Image src={src} alt={title} width={1080} height={1350} unoptimized priority className="h-auto w-full" onLoad={prepareFile} />
        {!file && <div className="tracked absolute inset-0 flex items-center justify-center bg-sand/40 text-xs font-bold">Kaart tekenen…</div>}
      </div>
      <button
        onClick={share}
        disabled={!file}
        className="tracked mt-5 w-full bg-trail px-4 py-4 text-sm font-bold text-sand transition hover:opacity-90 disabled:opacity-40"
      >
        Deel naar Strava
      </button>
    </div>
  );
}
