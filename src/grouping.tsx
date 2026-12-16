import { useLayoutEffect, useRef } from 'react';
import type { Service } from './catalog';
import { ServiceIcon } from './components';

export function GroupIcon({ service, label, base }: { service: Service; label: string; base?: string }) {
  if (service.playable) return <ServiceIcon service={service} base={base}/>;
  const initials = label.split(/\s+/).filter(word => word !== 'for').map(word => word[0]).join('').slice(0, 3).toUpperCase();
  return <span className="connect-monogram" aria-hidden="true">{initials}</span>;
}

export function useGroupAnimation(solvedCount: number) {
  const panel = useRef<HTMLDivElement>(null);
  const positions = useRef(new Map<string, DOMRect>());
  // Center each service over its original tile before moving it into the bar.
  useLayoutEffect(() => {
    const root = panel.current;
    if (!root || !positions.current.size) return;
    const rows = [...root.querySelectorAll<HTMLElement>('.connection')];
    const target = rows[solvedCount - 1];
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      for (const item of root.querySelectorAll<HTMLElement>('[data-service]')) {
        const from = positions.current.get(item.dataset.service!);
        if (!from) continue;
        const to = item.getBoundingClientRect();
        const x = from.left - to.left + (from.width - to.width) / 2;
        const y = from.top - to.top + (from.height - to.height) / 2;
        const scale = Math.min(1, from.width / to.width, from.height / to.height);
        item.animate([
          { transform: `translate(${x}px, ${y}px) scale(${scale})` },
          { transform: 'none' },
        ], { duration: 440, easing: 'cubic-bezier(.2,.75,.25,1)' });
      }
      for (const row of rows.slice(solvedCount - 1)) {
        row.querySelector('h2')?.animate([{ opacity: 0 }, { opacity: 1 }], { delay: 300, duration: 200, fill: 'backwards' });
      }
    }
    positions.current.clear();
  }, [solvedCount]);
  function capture() {
    panel.current?.querySelectorAll<HTMLElement>('.connect-tiles button').forEach(tile => {
      positions.current.set(tile.dataset.service!, tile.getBoundingClientRect());
    });
  }
  return { panel, capture };
}
