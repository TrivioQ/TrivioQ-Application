import React, { useState } from 'react';
import { View } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { Check, Clock3, Eye, X, Zap, type LucideIcon } from './icons';
import { Text, toneColors, type Tone } from './ui';

export interface StripMark {
  /** Position inside the window, 0 (start) to 1 (end). */
  at: number;
  kind: 'correct' | 'wrong' | 'shown' | 'live' | 'next';
  label: string;
}

const KIND: Record<StripMark['kind'], { icon: LucideIcon; tone: Tone }> = {
  correct: { icon: Check, tone: 'action' },
  wrong: { icon: X, tone: 'bad' },
  shown: { icon: Eye, tone: 'plain' },
  live: { icon: Zap, tone: 'tileB' },
  next: { icon: Clock3, tone: 'plain' },
};

const GAP = 4;
const TILE = 30;
const CHAR = 7.2; // average label glyph width at 13pt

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

/** The day's active window as a track: answered drops, the live one and the next. Same layout rules as the web strip. */
export function DayStrip({ marks, progress, endLabel, summary }: { marks: StripMark[]; progress: number; endLabel: string; summary: string }) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);

  const sorted = [...marks].sort((a, b) => a.at - b.at);
  const fits = sorted.length * (TILE + GAP) <= width;
  // Busy days (Premium allows 100 drops) fall back to slim ticks.
  const size = fits ? TILE : Math.max(3, Math.min(12, Math.floor(width / Math.max(1, sorted.length)) - GAP));
  const xs = width ? layout(sorted, width, size) : [];

  // Place labels by importance and skip any that would collide.
  const taken: [number, number][] = [[width - endLabel.length * CHAR - 8, width]];
  const labelled = new Set<number>();
  const weight = (m: StripMark) => (m.kind === 'live' ? 2 : m.kind === 'next' ? 1 : 0);
  const order = sorted.map((_, i) => i).sort((a, b) => weight(sorted[b]) - weight(sorted[a]) || a - b);
  for (const i of order) {
    const from = xs[i];
    const to = from + sorted[i].label.length * CHAR + 8;
    if (to > width || taken.some(([a, b]) => from < b && to > a)) continue;
    taken.push([from, to]);
    labelled.add(i);
  }

  const track = { position: 'absolute', left: 0, top: TILE / 2 - 3, height: 6, borderRadius: 3 } as const;

  return (
    <View accessible accessibilityRole="image" accessibilityLabel={summary} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ height: TILE + 26 }}>
      <View style={[track, { right: 0, backgroundColor: colors.sunk }]} />
      <View style={[track, { width: `${Math.min(1, Math.max(0, progress)) * 100}%`, backgroundColor: colors.action }]} />
      {xs.map((x, i) => {
        const { icon: Icon, tone } = KIND[sorted[i].kind];
        const next = sorted[i].kind === 'next';
        const c = toneColors(tone, colors);
        return (
          <View key={i} style={{ position: 'absolute', top: 0, left: x, width: size, height: TILE, borderRadius: Math.min(9, size / 2.5), alignItems: 'center', justifyContent: 'center', backgroundColor: next ? colors.surface : c.bg, borderWidth: next ? 1.5 : 0, borderStyle: next ? 'dashed' : 'solid', borderColor: colors.control }}>
            {fits && <Icon size={16} color={c.fg} strokeWidth={2.4} />}
          </View>
        );
      })}
      {xs.map(
        (x, i) =>
          labelled.has(i) && (
            <Text key={`l${i}`} allowFontScaling={false} variant={sorted[i].kind === 'live' ? 'captionStrong' : 'caption'} tone={sorted[i].kind === 'live' ? 'hot' : 'mute'} style={{ position: 'absolute', left: x, top: TILE + 6 }}>
              {sorted[i].label}
            </Text>
          ),
      )}
      <Text allowFontScaling={false} variant="caption" tone="mute" style={{ position: 'absolute', right: 0, top: TILE + 6 }}>
        {endLabel}
      </Text>
    </View>
  );
}
