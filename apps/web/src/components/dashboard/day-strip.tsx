'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Clock3, Eye, X, Zap, type LucideIcon } from 'lucide-react';
import { cx } from '../ui';

export interface StripMark {
  /** Position inside the window, 0 (start) to 1 (end). */
  at: number;
  kind: 'correct' | 'wrong' | 'shown' | 'live' | 'next';
  label: string;
}

const KIND: Record<StripMark['kind'], { icon: LucideIcon; tile: string }> = {
  correct: { icon: Check, tile: 'bg-action text-action-fg' },
  wrong: { icon: X, tile: 'bg-bad-soft text-bad' },
  shown: { icon: Eye, tile: 'bg-sunk text-mute' },
  live: { icon: Zap, tile: 'bg-tile-b text-tile-ink' },
  next: { icon: Clock3, tile: 'border-2 border-dashed border-control bg-surface text-mute' },
};

const GAP = 4;
const CHAR = 7.2; // average label glyph width at 13px

/** Left offsets that keep tiles in time order, inside the track and off each other. */
function layout(marks: StripMark[], width: number, size: number): number[] {
  const step = size + GAP;
  const xs = marks.map((m) => Math.min(1, Math.max(0, m.at)) * (width - size));
  for (let i = 1; i < xs.length; i++) xs[i] = Math.max(xs[i], xs[i - 1] + step);
  let limit = width - size;
  for (let i = xs.length - 1; i >= 0; i--) {
    xs[i] = Math.min(xs[i], limit);
    limit = xs[i] - step;
  }
  return xs;
}

/** The day's active window as a track: answered drops, the live one and the next. */
export function DayStrip({ marks, progress, endLabel, summary }: { marks: StripMark[]; progress: number; endLabel: string; summary: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setWidth(el.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const sorted = [...marks].sort((a, b) => a.at - b.at);
  const full = width >= 560 ? 40 : 30;
  const fits = sorted.length * (full + GAP) <= width;
  // Busy days (Premium allows 100 drops) fall back to slim ticks.
  const size = fits ? full : Math.max(3, Math.min(12, Math.floor(width / Math.max(1, sorted.length)) - GAP));
  const xs = width ? layout(sorted, width, size) : [];

  // Place labels by importance and skip any that would collide.
  const endWidth = endLabel.length * CHAR;
  const taken: [number, number][] = [[width - endWidth - 8, width]];
  const labelled = new Set<number>();
  const order = sorted.map((_, i) => i).sort((a, b) => Number(sorted[b].kind === 'live') - Number(sorted[a].kind === 'live') || Number(sorted[b].kind === 'next') - Number(sorted[a].kind === 'next') || a - b);
  for (const i of order) {
    const from = xs[i];
    const to = from + sorted[i].label.length * CHAR + 8;
    if (to > width || taken.some(([a, b]) => from < b && to > a)) continue;
    taken.push([from, to]);
    labelled.add(i);
  }

  return (
    <div ref={ref} role="img" aria-label={summary} className="relative" style={{ height: full + 26 }}>
      <div className="absolute inset-x-0 h-1.5 rounded-full bg-sunk" style={{ top: full / 2 - 3 }} />
      <div className="absolute left-0 h-1.5 rounded-full bg-action" style={{ top: full / 2 - 3, width: `${Math.min(1, Math.max(0, progress)) * 100}%` }} />
      {xs.map((x, i) => {
        const { icon: Icon, tile } = KIND[sorted[i].kind];
        return (
          <span key={i} className={cx('absolute top-0 inline-flex items-center justify-center', tile)} style={{ left: x, width: size, height: full, borderRadius: Math.min(11, size / 2.5) }}>
            {fits && <Icon style={{ width: full / 2, height: full / 2 }} />}
          </span>
        );
      })}
      {xs.map(
        (x, i) =>
          labelled.has(i) && (
            <span key={`l${i}`} className={cx('absolute whitespace-nowrap text-[13px] leading-4 tabular-nums', sorted[i].kind === 'live' ? 'font-bold text-hot' : 'font-medium text-mute')} style={{ left: x, top: full + 6 }}>
              {sorted[i].label}
            </span>
          ),
      )}
      <span className="absolute right-0 whitespace-nowrap text-[13px] font-medium leading-4 tabular-nums text-mute" style={{ top: full + 6 }}>
        {endLabel}
      </span>
    </div>
  );
}
