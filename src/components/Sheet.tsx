'use client';
import { useEffect, useRef } from 'react';

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null, key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    box.current?.focus(); addEventListener('keydown', key);
    return () => { removeEventListener('keydown', key); before?.focus?.({ preventScroll: true }); };
  }, [onClose]);
  return <div className="sheet" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
    <section ref={box} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} style={{ outline: 'none' }}>
      <header><h3>{title}</h3><button className="close" onClick={onClose}>Close</button></header>
      {children}
    </section>
  </div>;
}
