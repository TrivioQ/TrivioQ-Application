'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { OptionButton } from './ui';

const CORRECT = 2;

/** One practice question, used on the landing page and in onboarding. */
export function SampleQuestion({ onAnswered, prompt }: { onAnswered?: () => void; prompt?: string }) {
  const t = useTranslations('sample');
  const [choice, setChoice] = useState<number | null>(null);
  const answered = choice !== null;

  return (
    <div className="flex flex-col gap-[18px]">
      <h2 className="font-display text-2xl font-semibold leading-tight sm:text-[28px]">{t('question')}</h2>
      <div className="flex flex-col gap-2.5">
        {[t('o1'), t('o2'), t('o3'), t('o4')].map((option, i) => (
          <OptionButton
            key={option}
            index={i}
            state={!answered ? 'idle' : i === CORRECT ? 'correct' : i === choice ? 'wrong' : 'dim'}
            correctLabel={t('correct')}
            wrongLabel={t('yourAnswer')}
            disabled={answered}
            onClick={() => {
              setChoice(i);
              onAnswered?.();
            }}
          >
            {option}
          </OptionButton>
        ))}
      </div>
      <p aria-live="polite" className="min-h-[72px] text-[15px] leading-relaxed text-mute sm:min-h-[48px]">
        {answered ? `${choice === CORRECT ? t('right') : t('wrong')} ${t('explanation')}` : prompt}
      </p>
    </div>
  );
}
