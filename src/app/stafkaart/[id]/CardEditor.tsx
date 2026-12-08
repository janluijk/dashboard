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
    <div className="fx-rise mt-6">
      <label className="tracked block text-muted" htmlFor="title">
        Titel
      </label>
      <input
        id="title"
        value={title}
        onChange={(e) => {
          setTitle(e.target.value);
          setFile(null);
        }}
        className="serif mt-2 w-full rounded-2xl border border-line bg-surface px-4 py-3 text-2xl outline-none transition focus:border-accent/60"
      />
      <div className="relative mt-5 overflow-hidden rounded-3xl border border-line bg-paper-deep shadow-[0_30px_80px_-30px_rgb(0_0_0/0.9)]">
        <Image src={src} alt={title} width={1080} height={1080} unoptimized priority className="h-auto w-full" onLoad={prepareFile} />
        {!file && <div className="absolute inset-0 flex items-center justify-center bg-paper/60 text-sm text-muted backdrop-blur-sm">Tabel zetten…</div>}
      </div>
      <button
        onClick={share}
        disabled={!file}
        className="pill mt-5 w-full justify-center bg-accent py-4 text-white hover:bg-accent-deep"
      >
        Opslaan of delen
      </button>
    </div>
  );
}
