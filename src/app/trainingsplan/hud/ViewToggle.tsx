'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useTransition, type MouseEvent } from 'react';
import { VIEW_COOKIE, VIEW_COOKIE_MAX_AGE_SECONDS, VIEW_COOKIE_PATH, type ViewMode } from '../view-mode';

const OPTIONS: { mode: ViewMode; label: string }[] = [
  { mode: 'zen', label: 'Zen' },
  { mode: 'full', label: 'Volledig' },
];

function rememberViewMode(mode: ViewMode) {
  document.cookie = `${VIEW_COOKIE}=${mode}; path=${VIEW_COOKIE_PATH}; max-age=${VIEW_COOKIE_MAX_AGE_SECONDS}; samesite=lax`;
}

export function ViewToggle({ mode }: { mode: ViewMode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();
  const choose = (event: MouseEvent<HTMLAnchorElement>, next: ViewMode) => {
    const isModified = event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0;
    if (isModified) {
      return;
    }
    event.preventDefault();
    rememberViewMode(next);
    const hasViewParam = new URLSearchParams(window.location.search).has('view');
    const isSameView = next === mode && !hasViewParam;
    if (isSameView) {
      return;
    }
    startTransition(() => {
      if (hasViewParam) {
        router.replace(pathname);
        return;
      }
      router.refresh();
      window.scrollTo({ top: 0 });
    });
  };
  return (
    <nav aria-label="Weergave" className={`view-toggle ${isPending ? 'is-pending' : ''}`}>
      {OPTIONS.map((option) => (
        <a
          key={option.mode}
          href={`${pathname}?view=${option.mode}`}
          className="view-toggle-option"
          aria-current={option.mode === mode ? 'page' : undefined}
          onClick={(event) => choose(event, option.mode)}
        >
          {option.label}
        </a>
      ))}
    </nav>
  );
}
