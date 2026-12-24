'use client';

import { useTranslations } from 'next-intl';
import { Check, Eye, X } from 'lucide-react';
import type { DropHistoryItem } from '@trivioq/shared-types';
import { MarkdownContent } from '../markdown-content';
import { IconTile, cx } from '../ui';

export const dropStatus = (drop: DropHistoryItem) => (drop.revealedAnswer ? 'revealed' : drop.wasCorrect ? 'correct' : 'incorrect');

const STATUS = {
  correct: { icon: Check, tone: 'accent' },
  incorrect: { icon: X, tone: 'bad' },
  revealed: { icon: Eye, tone: 'plain' },
} as const;

/** One answered drop: result, question, answer, points and time. */
export function DropRow({ drop, time }: { drop: DropHistoryItem; time: string }) {
  const t = useTranslations('history');
  const status = dropStatus(drop);
  const selected = drop.question.choices.find((c) => c.id === drop.selectedChoiceId)?.text;
  const correct = drop.question.choices.find((c) => c.isCorrect)?.text;

  return (
    <>
      <IconTile icon={STATUS[status].icon} tone={STATUS[status].tone} label={t(`filter.${status}`)} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="break-words text-base font-semibold leading-snug">
          <MarkdownContent inline>{drop.question.questionText}</MarkdownContent>
        </div>
        <div className="flex flex-wrap gap-x-3 text-sm leading-normal text-mute">
          {status === 'incorrect' && selected && (
            <span>
              {t('yourAnswer')} <MarkdownContent inline>{selected}</MarkdownContent>
            </span>
          )}
          {correct && (
            <span>
              {status !== 'correct' && `${t('correctAnswer')} `}
              <MarkdownContent inline>{correct}</MarkdownContent>
            </span>
          )}
        </div>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1 whitespace-nowrap">
        <span className={cx('font-display text-base font-bold', drop.pointsAwarded > 0 ? 'text-accent' : 'text-mute')}>{drop.pointsAwarded > 0 ? `+${drop.pointsAwarded}` : '0'}</span>
        <span className="text-[13px] tabular-nums text-mute">{time}</span>
      </div>
    </>
  );
}
