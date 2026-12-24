'use client';

import { useMemo } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Flame } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Modal } from './modal';
import { Button, H2, IconTile } from './ui';

const TILES = ['bg-tile-b', 'bg-tile-c', 'bg-action'];

/** Celebration dialog shown when a streak milestone is reached. */
export function MilestoneModal({ streak, onClose }: { streak: number | null; onClose: () => void }) {
  const t = useTranslations('milestone');
  const reduceMotion = useReducedMotion();
  const pieces = useMemo(() => Array.from({ length: 18 }, (_, i) => ({ tile: TILES[i % TILES.length], left: Math.random() * 96, delay: Math.random() * 0.4, size: 10 + Math.random() * 12 })), [streak]);

  return (
    <Modal open={!!streak} onClose={onClose} labelledBy="milestone-title" className="max-w-sm overflow-hidden">
      <div className="relative flex flex-col items-center gap-3 p-8 text-center">
        {!reduceMotion && pieces.map((p, i) => <motion.span key={i} aria-hidden="true" className={`pointer-events-none absolute top-0 rounded-[4px] ${p.tile}`} style={{ left: `${p.left}%`, width: p.size, height: p.size }} initial={{ y: -30, rotate: 0 }} animate={{ y: 460, rotate: i % 2 ? 300 : -300 }} transition={{ duration: 1.8, delay: p.delay, ease: 'easeIn' }} />)}
        <IconTile icon={Flame} tone="tile-b" className="h-16 w-16 rounded-2xl [&>svg]:h-8 [&>svg]:w-8" />
        <H2 id="milestone-title" className="text-[28px]">
          {t('title', { count: streak ?? 0 })}
        </H2>
        <p className="text-mute">{t('body')}</p>
        <Button autoFocus onClick={onClose} className="mt-2">
          {t('cta')}
        </Button>
      </div>
    </Modal>
  );
}
