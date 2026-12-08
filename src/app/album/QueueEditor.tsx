'use client';

import { useActionState, useTransition } from 'react';
import { addAlbumAction, removeAlbumAction, type ActionResult } from './actions';
import type { QueueRow } from '@/lib/aotw/store';

const MAX_QUEUE = 5;

export function QueueEditor({ queue }: { queue: QueueRow[] }) {
  const [state, formAction, isAdding] = useActionState<ActionResult, FormData>(addAlbumAction, { error: null });
  const [isRemoving, startTransition] = useTransition();
  const isFull = queue.length >= MAX_QUEUE;

  return (
    <div>
      <ol className="border-t-2 border-ink">
        {queue.map((album, index) => (
          <li key={album.id} className="flex items-baseline gap-4 border-b border-rule py-3">
            <span className="data w-6 shrink-0 text-sm text-accent">{index + 1}</span>
            <div className="min-w-0 flex-1">
              <p className="text-lg leading-tight">{album.title}</p>
              <p className="text-sm text-muted">{album.artist}</p>
            </div>
            {index === 0 && <span className="tracked hidden text-[10px] text-accent sm:inline">volgende</span>}
            <button
              type="button"
              disabled={isRemoving}
              onClick={() => startTransition(async () => void (await removeAlbumAction(album.id)))}
              className="tracked text-[10px] text-muted transition hover:text-accent"
            >
              Weg
            </button>
          </li>
        ))}
        {Array.from({ length: MAX_QUEUE - queue.length }, (_, index) => (
          <li key={`empty-${index}`} className="flex items-baseline gap-4 border-b border-rule py-3 text-muted">
            <span className="data w-6 shrink-0 text-sm">{queue.length + index + 1}</span>
            <span className="data text-sm">leeg</span>
          </li>
        ))}
      </ol>
      {!isFull && (
        <form action={formAction} className="mt-5 grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
          <input name="title" required maxLength={150} placeholder="Album" className="border border-rule bg-paper-deep px-3 py-2 outline-none focus:border-accent" />
          <input name="artist" required maxLength={150} placeholder="Artiest" className="border border-rule bg-paper-deep px-3 py-2 outline-none focus:border-accent" />
          <button type="submit" disabled={isAdding} className="tracked bg-accent px-4 py-2 text-xs text-white transition hover:bg-accent-deep disabled:opacity-60">
            {isAdding ? 'Bezig' : 'Voeg toe'}
          </button>
        </form>
      )}
      {state.error && <p className="data mt-3 text-sm text-accent">{state.error}</p>}
    </div>
  );
}
