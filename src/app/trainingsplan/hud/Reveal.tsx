'use client';

import type { CSSProperties, ReactNode } from 'react';
import { useInView } from './hooks';

type RevealProps = {
  children: ReactNode;
  className?: string;
  stagger?: number;
};

export function Reveal({ children, className = '', stagger = 0 }: RevealProps) {
  const [ref, isInView] = useInView<HTMLDivElement>();
  const style = { '--stagger': stagger } as CSSProperties;
  return (
    <div ref={ref} className={`hud-reveal ${isInView ? 'is-in' : ''} ${className}`} style={style}>
      {children}
    </div>
  );
}
