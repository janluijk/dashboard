'use client';

import type { ReactNode } from 'react';

export type TooltipRow = { key: string; value: string; label: string; swatch?: string };

export function ChartTooltip({ x, y, containerWidth, title, rows, footer }: { x: number; y: number; containerWidth: number; title: string; rows: TooltipRow[]; footer?: ReactNode }) {
  const isRightHalf = x > containerWidth / 2;
  const style = isRightHalf ? { right: Math.max(0, containerWidth - x + 12), top: y } : { left: x + 12, top: y };
  return (
    <div className="hud-tooltip" style={style} role="status">
      <p className="hud-label text-accent">{title}</p>
      <div className="mt-1 space-y-0.5">
        {rows.map((row) => (
          <p key={row.key} className="flex items-center gap-2">
            {row.swatch ? <span className="inline-block h-[2px] w-3" style={{ background: row.swatch }} /> : null}
            <span className="font-semibold text-ink">{row.value}</span>
            <span className="text-muted">{row.label}</span>
          </p>
        ))}
      </div>
      {footer ? <div className="mt-1 text-muted">{footer}</div> : null}
    </div>
  );
}
