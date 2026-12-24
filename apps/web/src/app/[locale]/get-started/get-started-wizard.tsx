'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { BellRing, Check, Clock3, Eye, Gem, Layers, LoaderCircle, Trophy } from 'lucide-react';
import { toast } from 'sonner';
import { MIN_CATEGORIES, localHHMMToUtc } from '@trivioq/shared-types';
import { makeAPICallV1 } from '@/lib/api';
import { isValidTime } from '@/lib/format';
import { useDropLimits } from '@/lib/queries';
import { CategoryPicker, useCategories } from '@/components/category-picker';
import { SampleQuestion } from '@/components/sample-question';
import { Brand } from '@/components/shell';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button, Field, IconTile, cx } from '@/components/ui';

const STEPS = ['intro', 'sample', 'categories', 'trial', 'activeTime', 'finish'] as const;
type StepId = (typeof STEPS)[number];
const TOTAL_STEPS = STEPS.length;
const ROTATION_INTERVAL_MS = 2800;

export function GetStartedWizard() {
  const router = useRouter();
  const t = useTranslations('getStarted');
  const tCommon = useTranslations('common');
  const [step, setStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);

  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [activeStart, setActiveStart] = useState<string>('09:00');
  const [activeEnd, setActiveEnd] = useState<string>('17:00');
  const [trialAccepted, setTrialAccepted] = useState(false);
  const [sampleAnswered, setSampleAnswered] = useState(false);
  const limits = useDropLimits();
  const { data: categories } = useCategories();
  const stepId: StepId = STEPS[step - 1];

  // Start with everything selected, so people remove what they don't like.
  useEffect(() => {
    const names = categories?.categories.map((c) => c.name) ?? [];
    if (names.length > 0) setSelectedCategories(names);
  }, [categories]);

  const loadingMessages = useMemo(() => [t('step4LoadingMsg1'), t('step4LoadingMsg2'), t('step4LoadingMsg3'), t('step4LoadingMsg4'), t('step4LoadingMsg5')], [t]);

  const [loadingMessageIdx, setLoadingMessageIdx] = useState(0);

  useEffect(() => {
    if (!submitting) {
      setLoadingMessageIdx(0);
      return;
    }
    const id = setInterval(() => {
      setLoadingMessageIdx((i) => (i + 1) % loadingMessages.length);
    }, ROTATION_INTERVAL_MS);
    return () => clearInterval(id);
  }, [submitting, loadingMessages.length]);

  function canAdvance(): { ok: boolean; reason?: string } {
    if (stepId === 'categories') {
      if (selectedCategories.length < MIN_CATEGORIES) return { ok: false, reason: t('step1MinError', { count: MIN_CATEGORIES }) };
    }
    if (stepId === 'trial') {
      if (!trialAccepted) return { ok: false, reason: t('trialRequiredError') };
    }
    if (stepId === 'activeTime') {
      if (!isValidTime(activeStart) || !isValidTime(activeEnd)) {
        return { ok: false, reason: t('timesInvalidError') };
      }
    }
    return { ok: true };
  }

  async function submit() {
    setSubmitting(true);
    try {
      await makeAPICallV1('onboarding/complete', {
        method: 'POST',
        body: {
          categoryNames: selectedCategories,
          // Entered in the browser's local time; the API stores UTC.
          activeWindowStart: localHHMMToUtc(activeStart),
          activeWindowEnd: localHHMMToUtc(activeEnd),
          acceptTrial: true,
        },
      });
      router.push('/dashboard');
    } catch (err: any) {
      toast.error(err.message || t('submitFailed'));
      setSubmitting(false);
    }
  }

  async function next() {
    const check = canAdvance();
    if (!check.ok) {
      toast.error(check.reason || t('step1MinError', { count: MIN_CATEGORIES }));
      return;
    }
    if (step < TOTAL_STEPS) {
      setStep(step + 1);
      return;
    }
    await submit();
  }

  function back() {
    if (step > 1) setStep(step - 1);
  }

  const advanceLabel = useMemo(() => {
    if (stepId === 'intro') return t('introContinue');
    if (stepId === 'sample') return sampleAnswered ? t('introContinue') : t('sampleSkip');
    if (stepId === 'categories') return t('step1Continue');
    if (stepId === 'trial') return t('step2Cta');
    if (stepId === 'activeTime') return t('step3Continue');
    return t('step4Submit');
  }, [stepId, sampleAnswered, t]);

  const titles: Record<StepId, [string, string]> = {
    intro: [t('introTitle'), t('introDesc')],
    sample: [t('sampleTitle'), t('sampleDesc')],
    categories: [t('step1Title'), t('step1Desc', { count: MIN_CATEGORIES })],
    trial: [t('step2Title'), t('step2Desc')],
    activeTime: [t('step3Title'), t('step3Desc')],
    finish: [t('step4Title'), t('step4Desc')],
  };
  const [title, desc] = titles[stepId];
  const missing = MIN_CATEGORIES - selectedCategories.length;
  const blocked = stepId === 'categories' && missing > 0;

  return (
    <div className="mx-auto max-w-[760px] px-4 pb-16 sm:px-6">
      <header className="flex items-center justify-between py-5">
        <Brand />
        <ThemeToggle />
      </header>

      <div className="mb-7 flex flex-col gap-2.5 pt-3">
        <div role="progressbar" aria-valuemin={1} aria-valuemax={TOTAL_STEPS} aria-valuenow={step} aria-label={t('stepOf', { n: step, total: TOTAL_STEPS })} className="flex gap-1.5">
          {STEPS.map((id, i) => (
            <span key={id} className={cx('h-2.5 flex-1 rounded', i < step ? 'bg-action' : 'bg-line')} />
          ))}
        </div>
        <p className="text-sm text-mute">{t('stepOf', { n: step, total: TOTAL_STEPS })}</p>
      </div>

      <section className="flex flex-col gap-6 rounded-card border border-line bg-surface p-5 sm:p-10">
        {submitting ? (
          <div className="flex flex-col items-center gap-5 py-12 text-center" role="status" aria-live="polite">
            <LoaderCircle className="h-12 w-12 animate-spin text-accent" aria-hidden="true" />
            <p className="font-semibold">{loadingMessages[loadingMessageIdx]}</p>
            <p className="text-sm text-mute">{t('step4LoadingHint')}</p>
          </div>
        ) : (
          <>
            <div className="flex flex-col gap-2">
              <h1 className="text-balance font-display text-[28px] font-bold leading-[1.1] sm:text-4xl">{title}</h1>
              <p className="text-mute">{desc}</p>
            </div>

            {stepId === 'intro' && (
              <ol className="flex flex-col gap-5">
                {(
                  [
                    ['tile-c', BellRing, t('how1Title'), t('how1Desc')],
                    ['tile-b', Eye, t('how2Title'), t('how2Desc')],
                    ['action', Trophy, t('how3Title'), t('how3Desc')],
                  ] as const
                ).map(([tone, icon, name, body]) => (
                  <li key={name} className="flex items-center gap-4">
                    <IconTile icon={icon} tone={tone} className="h-[52px] w-[52px] rounded-[14px] [&>svg]:h-6 [&>svg]:w-6" />
                    <div>
                      <p className="font-display text-lg font-semibold">{name}</p>
                      <p className="text-[15px] text-mute">{body}</p>
                    </div>
                  </li>
                ))}
              </ol>
            )}

            {stepId === 'sample' && <SampleQuestion onAnswered={() => setSampleAnswered(true)} />}

            {stepId === 'categories' && <CategoryPicker selected={selectedCategories} onChange={setSelectedCategories} />}

            {stepId === 'trial' && (
              <>
                <ul className="flex flex-col gap-3.5">
                  {[t('trialDrops', { premium: limits.premium, free: limits.free }), t('trialOnDemand'), t('trialAfter')].map((line) => (
                    <li key={line} className="flex gap-3">
                      <Check className="mt-0.5 h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
                      {line}
                    </li>
                  ))}
                </ul>
                <label className="flex cursor-pointer items-start gap-2.5 py-2 text-[15px]">
                  <input type="checkbox" checked={trialAccepted} onChange={(e) => setTrialAccepted(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0" />
                  {t('trialAcceptance')}
                </label>
              </>
            )}

            {stepId === 'activeTime' && (
              <>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field id="start" type="time" label={t('step3StartLabel')} value={activeStart} onChange={(e) => setActiveStart(e.target.value)} />
                  <Field id="end" type="time" label={t('step3EndLabel')} value={activeEnd} onChange={(e) => setActiveEnd(e.target.value)} />
                </div>
                <p className="text-[15px] text-mute">{t('timeZoneHint', { tz: Intl.DateTimeFormat().resolvedOptions().timeZone })}</p>
              </>
            )}

            {stepId === 'finish' && (
              <ul className="flex flex-col gap-3.5">
                {(
                  [
                    [Layers, t('summaryCategories', { count: selectedCategories.length })],
                    [Clock3, t('summaryActiveWindow', { start: activeStart, end: activeEnd })],
                    [Gem, t('summaryTrial')],
                  ] as const
                ).map(([Icon, line]) => (
                  <li key={line} className="flex items-center gap-3">
                    <Icon className="h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
                    {line}
                  </li>
                ))}
              </ul>
            )}

            <div className="flex justify-between gap-3 border-t border-line pt-5">
              <Button kind="line" onClick={back} disabled={step === 1}>
                {tCommon('back')}
              </Button>
              <Button onClick={next} disabled={blocked}>
                {blocked ? t('pickMore', { count: missing }) : advanceLabel}
              </Button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
