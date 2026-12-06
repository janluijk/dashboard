'use client';

import { useEffect } from 'react';

function hasScrollTimeline(): boolean {
  return typeof CSS !== 'undefined' && CSS.supports('animation-timeline: scroll()');
}

export function ScrollProgress() {
  useEffect(() => {
    const root = document.documentElement;
    const isNative = hasScrollTimeline();
    let frame = 0;
    const measureSpan = () => {
      const span = Math.max(1, root.scrollHeight - window.innerHeight);
      document.querySelector<HTMLElement>('.hud-backdrop')?.style.setProperty('--hud-scroll-span', `${span}px`);
      return span;
    };
    const paint = () => {
      frame = 0;
      const span = Math.max(1, root.scrollHeight - window.innerHeight);
      const progress = Math.min(1, Math.max(0, window.scrollY / span)).toFixed(4);
      document.querySelectorAll<HTMLElement>('[data-hud-progress]').forEach((element) => element.style.setProperty('--hud-progress', progress));
    };
    const schedule = () => {
      const isScheduled = frame !== 0;
      if (isScheduled) {
        return;
      }
      frame = requestAnimationFrame(paint);
    };
    measureSpan();
    const resizeObserver = new ResizeObserver(() => {
      measureSpan();
      schedule();
    });
    resizeObserver.observe(document.body);
    if (!isNative) {
      schedule();
      window.addEventListener('scroll', schedule, { passive: true });
    }
    return () => {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      window.removeEventListener('scroll', schedule);
    };
  }, []);

  return (
    <div className="hud-progress" aria-hidden="true">
      <span className="hud-progress-fill" data-hud-progress />
    </div>
  );
}
