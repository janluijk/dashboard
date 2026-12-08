import type { SessionBuild } from '@/lib/trainingsplan/today';

export function BuildLine({ build, className = '' }: { build: SessionBuild; className?: string }) {
  return (
    <p className={`data text-muted ${className}`}>
      {build.warmupKm} km in · {build.cooldownKm} km uit · <span className="text-ink">{build.totalKm} km</span> totaal
    </p>
  );
}
