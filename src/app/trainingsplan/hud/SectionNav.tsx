'use client';

import { useEffect, useRef, useState, type MouseEvent } from 'react';
import type { SectionSpec } from '../sections';
import { useReducedMotion } from './hooks';

const SPY_LINE = 0.3;
const BOTTOM_SLACK_PX = 4;

function useActiveSection(sections: SectionSpec[]): string {
  const key = sections.map((section) => section.id).join('|');
  const [active, setActive] = useState(sections[0]?.id ?? '');
  useEffect(() => {
    const ids = key.split('|');
    let frame = 0;
    const measure = () => {
      frame = 0;
      const root = document.documentElement;
      const isAtBottom = window.innerHeight + window.scrollY >= root.scrollHeight - BOTTOM_SLACK_PX;
      if (isAtBottom) {
        setActive(ids[ids.length - 1]);
        return;
      }
      const line = window.innerHeight * SPY_LINE;
      const passed = ids.filter((id) => (document.getElementById(id)?.getBoundingClientRect().top ?? Number.POSITIVE_INFINITY) <= line);
      setActive(passed[passed.length - 1] ?? ids[0]);
    };
    const schedule = () => {
      const isScheduled = frame !== 0;
      if (isScheduled) {
        return;
      }
      frame = requestAnimationFrame(measure);
    };
    schedule();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [key]);
  return active;
}

function useJump(): (event: MouseEvent<HTMLAnchorElement>, id: string) => void {
  const isReduced = useReducedMotion();
  return (event, id) => {
    const target = document.getElementById(id);
    const isModified = event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0;
    if (!target || isModified) {
      return;
    }
    event.preventDefault();
    target.scrollIntoView({ behavior: isReduced ? 'auto' : 'smooth', block: 'start' });
    target.focus({ preventScroll: true });
    window.history.replaceState(window.history.state, '', `#${id}`);
  };
}

export function SideNav({ sections }: { sections: SectionSpec[] }) {
  const active = useActiveSection(sections);
  const jump = useJump();
  const activeSection = sections.find((section) => section.id === active) ?? sections[0];
  const lastIndex = sections[sections.length - 1]?.index ?? '00';
  return (
    <nav aria-label="Secties" className="hud-sidenav">
      <div className="flex items-baseline justify-between pe-1">
        <span className="hud-label">Sys/nav</span>
        <span className="data text-[10px] text-muted">
          <span className="text-accent">{activeSection?.index}</span>/{lastIndex}
        </span>
      </div>
      <div className="hud-navlist">
        <span className="hud-rail" aria-hidden="true">
          <span className="hud-rail-fill" data-hud-progress />
        </span>
        <ol className="grid gap-px">
          {sections.map((section) => (
            <li key={section.id}>
              <a
                href={`#${section.id}`}
                className="hud-navlink"
                aria-current={active === section.id ? 'location' : undefined}
                onClick={(event) => jump(event, section.id)}
              >
                <span className="hud-navlink-index">{section.index}</span>
                <span>{section.label}</span>
              </a>
            </li>
          ))}
        </ol>
      </div>
      <p className="hud-label mt-5 ps-[14px]">
        Anker <span className="data normal-case tracking-normal text-ink">#{active}</span>
      </p>
    </nav>
  );
}

export function TabBar({ sections }: { sections: SectionSpec[] }) {
  const active = useActiveSection(sections);
  const jump = useJump();
  const isReduced = useReducedMotion();
  const listRef = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const list = listRef.current;
    const link = list?.querySelector<HTMLElement>('[aria-current="location"]');
    if (!list || !link) {
      return;
    }
    const left = link.offsetLeft - (list.clientWidth - link.offsetWidth) / 2;
    list.scrollTo({ left, behavior: isReduced ? 'auto' : 'smooth' });
  }, [active, isReduced]);
  return (
    <nav aria-label="Secties" className="hud-tabbar xl:hidden">
      <ol ref={listRef} className="hud-tablist">
        {sections.map((section) => (
          <li key={section.id} className="flex">
            <a
              href={`#${section.id}`}
              className="hud-tab"
              aria-current={active === section.id ? 'location' : undefined}
              onClick={(event) => jump(event, section.id)}
            >
              <span className="hud-navlink-index">{section.index}</span>
              {section.label}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
