'use client';

import { useActionState, useTransition } from 'react';
import { addAlbumAction, removeAlbumAction, type ActionResult } from './actions';

export type QueueItem = { id: number; title: string; artist: string; cover: React.ReactNode };

const MAX_QUEUE = 5;

export function QueueEditor({ queue }: { queue: QueueItem[] }) {
  const [state, formAction, isAdding] = useActionState<ActionResult, FormData>(addAlbumAction, { error: null });
  const [isRemoving, startTransition] = useTransition();
  const isFull = queue.length >= MAX_QUEUE;

  return (
    <div>
      <ol className="space-y-2">
        {queue.map((album, index) => (
          <li
            key={album.id}
            className="aotw-rise group flex items-center gap-4 rounded-2xl bg-white/[0.03] p-2 pr-4 transition hover:bg-white/[0.06]"
            style={{ '--delay': `${index * 50}ms` } as React.CSSProperties}
          >
            <div className="w-14 shrink-0 overflow-hidden rounded-lg">{album.cover}</div>
            <div className="min-w-0 flex-1">
              <p className="truncate">{album.title}</p>
              <p className="truncate text-sm text-muted">{album.artist}</p>
            </div>
            {index === 0 && <span className="rounded-full bg-accent/15 px-3 py-1 text-xs text-accent">volgende</span>}
            <button
              type="button"
              disabled={isRemoving}
              onClick={() => startTransition(async () => void (await removeAlbumAction(album.id)))}
              className="text-muted opacity-0 transition group-hover:opacity-100 hover:text-accent max-sm:opacity-100"
              aria-label="Verwijder"
            >
              ✕
            </button>
          </li>
        ))}
      </ol>
      {!isFull && (
        <form action={formAction} className="mt-3 flex flex-wrap gap-2 rounded-2xl border border-dashed border-white/15 p-2 transition focus-within:border-accent/60">
          <input name="title" required maxLength={150} placeholder="Album" className="min-w-0 flex-1 bg-transparent px-3 py-2 outline-none placeholder:text-muted" />
          <input name="artist" required maxLength={150} placeholder="Artiest" className="min-w-0 flex-1 bg-transparent px-3 py-2 outline-none placeholder:text-muted" />
          <button
            type="submit"
            disabled={isAdding}
            className="h-10 w-10 shrink-0 rounded-full bg-accent text-xl leading-none text-white transition hover:scale-105 disabled:opacity-60"
            aria-label="Voeg toe"
          >
            +
          </button>
        </form>
      )}
      {state.error && <p className="mt-2 text-xs text-accent">{state.error}</p>}
    </div>
  );
}
