'use client';

import { useRef, useState, useTransition } from 'react';
import { commentAction, deleteCommentAction } from './actions';

export type CommentView = {
  id: number;
  userId: string;
  name: string;
  avatar: React.ReactNode;
  body: string;
  when: string;
  score: string | null;
};

export function Comments({ pickId, comments, listenerId }: { pickId: number; comments: CommentView[]; listenerId: string }) {
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSending, startTransition] = useTransition();
  const field = useRef<HTMLTextAreaElement>(null);

  function send() {
    const body = draft.trim();
    const isEmpty = body === '';
    if (isEmpty) {
      return;
    }
    startTransition(async () => {
      const result = await commentAction(pickId, body);
      setError(result.error);
      const isSent = result.error === null;
      if (isSent) {
        setDraft('');
        field.current?.focus();
      }
    });
  }

  return (
    <div>
      <ul className="space-y-5">
        {comments.map((comment, index) => (
          <li key={comment.id} className="aotw-rise group flex gap-3" style={{ '--delay': `${index * 40}ms` } as React.CSSProperties}>
            {comment.avatar}
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline gap-2 text-sm">
                <span className="font-medium">{comment.name}</span>
                {comment.score && <span className="data rounded-full bg-accent/15 px-2 text-[11px] text-accent">{comment.score}</span>}
                <span className="text-xs text-muted">{comment.when}</span>
                {comment.userId === listenerId && (
                  <button
                    type="button"
                    onClick={() => startTransition(async () => void (await deleteCommentAction(comment.id)))}
                    className="ml-auto text-xs text-muted opacity-0 transition group-hover:opacity-100 hover:text-accent"
                    aria-label="Verwijder"
                  >
                    ✕
                  </button>
                )}
              </div>
              <p className="mt-1 whitespace-pre-wrap break-words leading-relaxed text-ink/90">{comment.body}</p>
            </div>
          </li>
        ))}
      </ul>
      <div className="mt-6 flex items-end gap-2 rounded-3xl border border-white/10 bg-white/[0.03] p-2 pl-4 transition focus-within:border-accent/60">
        <textarea
          ref={field}
          value={draft}
          rows={1}
          maxLength={1000}
          placeholder="Zeg iets…"
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            const isSubmit = event.key === 'Enter' && !event.shiftKey;
            if (isSubmit) {
              event.preventDefault();
              send();
            }
          }}
          className="max-h-40 min-h-[2.5rem] flex-1 resize-none bg-transparent py-2 outline-none [field-sizing:content] placeholder:text-muted"
        />
        <button
          type="button"
          onClick={send}
          disabled={isSending || draft.trim() === ''}
          className="h-10 w-10 shrink-0 rounded-full bg-accent text-white transition hover:scale-105 disabled:scale-100 disabled:bg-white/10 disabled:text-muted"
          aria-label="Verstuur"
        >
          ↑
        </button>
      </div>
      {error && <p className="mt-2 text-xs text-accent">{error}</p>}
    </div>
  );
}
