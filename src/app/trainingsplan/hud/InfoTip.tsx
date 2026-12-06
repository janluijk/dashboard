import { useId, type ReactNode } from 'react';

export function InfoTip({ label, children, align = 'start' }: { label: string; children: ReactNode; align?: 'start' | 'end' }) {
  const id = useId();
  return (
    <span className={`hud-info ${align === 'end' ? 'is-end' : ''}`}>
      <button type="button" className="hud-info-button" aria-label={label} aria-describedby={id}>
        i
      </button>
      <span id={id} role="tooltip" className="hud-info-pop">
        {children}
      </span>
    </span>
  );
}

export function Estimate({ children = 'schatting' }: { children?: ReactNode }) {
  return <span className="hud-estimate">≈ {children}</span>;
}
