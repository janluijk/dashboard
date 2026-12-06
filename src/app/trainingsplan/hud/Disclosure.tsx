import type { ReactNode } from 'react';

export function Disclosure({ label, children, className = '' }: { label: string; children: ReactNode; className?: string }) {
  return (
    <details className={`hud-details ${className}`}>
      <summary className="hud-summary">
        <span className="hud-caret" aria-hidden="true">
          +
        </span>
        {label}
      </summary>
      {children}
    </details>
  );
}
