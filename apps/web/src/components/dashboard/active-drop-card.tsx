'use client';

import { useState, useEffect, useCallback } from 'react';
import { useTranslations } from 'next-intl';
import { useQueryClient } from '@tanstack/react-query';
import { Eye, Lightbulb, Timer, Zap } from 'lucide-react';
import { reachedStreakMilestone } from '@trivioq/shared-types';
import { makeAPICallV1, APIError } from '../../lib/api';
import { formatUntil, useToday } from '@/lib/queries';
import { useConfirm } from '../confirm-modal';
import { MarkdownContent } from '../markdown-content';
import { MilestoneModal } from '../milestone-modal';
import { ShareCardButton } from '../share-card-button';
import { Button, ButtonLink, H2, OptionButton, StackCard, Tag, cx, type OptionState } from '../ui';

interface ActiveDrop {
  dropId: string;
  questionId: string;
  category: string;
  difficulty: 'easy' | 'medium' | 'hard';
  questionText: string;
  options: { id: string; text: string }[];
  expiresAt: number;
  answerDeadline: number | null;
  pointsValue: number;
  hintCost: number;
  usedHint: boolean;
  revealedAnswer: boolean;
}

interface SubmitResult {
  isCorrect: boolean;
  correctOptionIndex: number | null;
  pointsAwarded: number;
  revealedAnswer: boolean;
  explanation?: string;
  newStreak: number;
  newTotalScore: number;
  category?: string;
}

function formatTime(seconds: number) {
  const m = Math.floor(seconds / 60)
    .toString()
    .padStart(2, '0');
  const s = (seconds % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

export default function ActiveDropCard() {
  const t = useTranslations('activeDrop');
  const commonT = useTranslations('common');
  const queryClient = useQueryClient();
  const [drop, setDrop] = useState<ActiveDrop | null>(null);
  const [loading, setLoading] = useState(true);
  const [revealed, setRevealed] = useState(false);
  const [timeLeft, setTimeLeft] = useState<number | null>(null);
  const [isExpired, setIsExpired] = useState(false);

  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [submitResult, setSubmitResult] = useState<SubmitResult | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [hintText, setHintText] = useState<string | null>(null);
  const [hintCostDeducted, setHintCostDeducted] = useState<number | null>(null);
  const [hintLoading, setHintLoading] = useState(false);

  const [revealedCorrectIndex, setRevealedCorrectIndex] = useState<number | null>(null);
  const [revealLoading, setRevealLoading] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [onDemandLoading, setOnDemandLoading] = useState(false);
  const [onDemandError, setOnDemandError] = useState<string | null>(null);

  const confirm = useConfirm();
  const tDash = useTranslations('dashboard');
  const [milestone, setMilestone] = useState<number | null>(null);
  const { data: today } = useToday();

  const handleOnDemand = async () => {
    setOnDemandLoading(true);
    setOnDemandError(null);
    try {
      await makeAPICallV1('drops/on-demand', { method: 'POST' });
      resetState();
      fetchActiveDrop();
    } catch (err) {
      const msg = err instanceof APIError ? err.message : t('failedOnDemand');
      setOnDemandError(msg);
    } finally {
      setOnDemandLoading(false);
    }
  };

  const fetchActiveDrop = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await makeAPICallV1<ActiveDrop>('drops/active');
      setDrop(data || null);
      if (data?.usedHint) setHintText(t('hintAlreadyUsed'));
    } catch (err) {
      if (err instanceof APIError && err.status === 404) {
        setDrop(null);
      } else {
        setError(t('failedLoadDrop'));
      }
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    fetchActiveDrop();
  }, [fetchActiveDrop]);

  // The day strip on the same screen shows whether a drop is live.
  const isLive = !!drop && !submitResult && !isExpired;
  useEffect(() => {
    queryClient.setQueryData(['activeDrop'], isLive ? { dropId: drop!.dropId } : null);
  }, [queryClient, isLive, drop]);

  useEffect(() => {
    if (drop?.answerDeadline) setRevealed(true);
  }, [drop?.answerDeadline]);

  // Use answerDeadline if the question has been revealed (server-enforced
  // per-difficulty timer), otherwise fall back to the overall drop expiration.
  const effectiveDeadline: number | null = drop?.answerDeadline ?? drop?.expiresAt ?? null;

  useEffect(() => {
    if (!effectiveDeadline || submitResult) return;

    const tick = () => {
      const diff = Math.max(0, Math.floor((effectiveDeadline - Date.now()) / 1000));
      setTimeLeft(diff);
      if (diff === 0) setIsExpired(true);
    };

    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [effectiveDeadline, submitResult]);

  const handleSubmit = async (option = selectedOption) => {
    if (!drop || isExpired || submitting || submitResult || option === null) return;
    setSubmitting(true);
    try {
      const result = await makeAPICallV1<SubmitResult>(`drops/${drop.dropId}/submit`, {
        method: 'POST',
        body: { selectedOptionIndex: option },
      });
      setSubmitResult(result);
      if (result.correctOptionIndex !== null) {
        setRevealedCorrectIndex(result.correctOptionIndex);
      }
      if (result.isCorrect) setMilestone(reachedStreakMilestone(result.newStreak));
      for (const key of ['userProfile', 'scoreHistory', 'recentDrops', 'today', 'leaderboardMe', 'dropHistory', 'mistakes']) {
        queryClient.invalidateQueries({ queryKey: [key] });
      }
    } catch {
      setError(t('failedSubmit'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleHint = async () => {
    if (!drop || hintText || hintLoading || isExpired || drop.usedHint) return;
    const ok = await confirm({
      title: t('hintTitle'),
      message: t('hintConfirm', { cost: drop.hintCost }),
    });
    if (!ok) return;
    setHintLoading(true);
    try {
      const result = await makeAPICallV1<{ hintText: string; hintCost: number }>(`drops/${drop.dropId}/hint`, { method: 'POST' });
      setHintText(result.hintText);
      setHintCostDeducted(result.hintCost);
    } catch (err) {
      const msg = err instanceof APIError ? err.message : t('failedHint');
      setError(msg);
    } finally {
      setHintLoading(false);
    }
  };

  const [revealQuestionLoading, setRevealQuestionLoading] = useState(false);

  const handleRevealQuestion = async () => {
    if (!drop || revealQuestionLoading || isExpired) return;
    setRevealQuestionLoading(true);
    try {
      const result = await makeAPICallV1<{ answerDeadline: number }>(`drops/${drop.dropId}/reveal-question`, { method: 'POST' });
      setRevealed(true);
      // Start the per-difficulty countdown immediately
      if (result.answerDeadline) {
        const diff = Math.max(0, Math.floor((result.answerDeadline - Date.now()) / 1000));
        setTimeLeft(diff);
        if (diff === 0) setIsExpired(true);
      }
      fetchActiveDrop(); // refresh so subsequent renders see server state
    } catch (err) {
      const msg = err instanceof APIError ? err.message : t('failedReveal');
      setError(msg);
    } finally {
      setRevealQuestionLoading(false);
    }
  };

  const handleReveal = async () => {
    if (!drop || revealedCorrectIndex !== null || revealLoading || submitResult) return;
    const ok = await confirm({
      title: t('showAnswer'),
      message: t('revealConfirm'),
      isDestructive: true,
    });
    if (!ok) return;
    setRevealLoading(true);
    try {
      const result = await makeAPICallV1<{ correctOptionIndex: number }>(`drops/${drop.dropId}/reveal-answer`, { method: 'POST' });
      setRevealedCorrectIndex(result.correctOptionIndex);
    } catch (err) {
      const msg = err instanceof APIError ? err.message : t('failedReveal');
      setError(msg);
    } finally {
      setRevealLoading(false);
    }
  };

  const resetState = () => {
    setRevealed(false);
    setTimeLeft(null);
    setIsExpired(false);
    setSelectedOption(null);
    setSubmitResult(null);
    setHintText(null);
    setHintCostDeducted(null);
    setRevealedCorrectIndex(null);
    setError(null);
  };

  const requestDrop = (
    <Button kind="line" icon={Zap} onClick={handleOnDemand} disabled={onDemandLoading}>
      {onDemandLoading ? t('requesting') : t('requestNextQuestion')}
    </Button>
  );
  const requestError = onDemandError && (
    <p role="alert" className="text-[15px] text-hot">
      {onDemandError}
    </p>
  );
  const body = 'flex flex-col justify-center gap-3.5 sm:min-h-[368px]';

  if (loading) {
    return (
      <StackCard>
        <div aria-busy="true" className={cx(body, 'min-h-[220px] animate-pulse')}>
          <div className="h-7 w-2/3 rounded-lg bg-sunk" />
          <div className="h-4 w-1/2 rounded-lg bg-sunk" />
        </div>
      </StackCard>
    );
  }

  if (error) {
    return (
      <StackCard>
        <div role="alert" className={body}>
          <p className="text-bad">{error}</p>
          <div>
            <Button kind="line" onClick={fetchActiveDrop}>
              {commonT('retry')}
            </Button>
          </div>
        </div>
      </StackCard>
    );
  }

  if (!drop) {
    return (
      <StackCard>
        <div className={body}>
          <H2 className="text-2xl sm:text-[28px]">{t('noActiveQuestion')}</H2>
          <p className="max-w-[52ch] text-mute">
            {today?.nextDropAt && `${tDash('nextDropAt', { when: formatUntil(today.nextDropAt, tDash) })}. `}
            {t('noActiveDesc')}
          </p>
          <div className="flex flex-wrap gap-2.5">
            {requestDrop}
            <ButtonLink href="/review" kind="line">
              {tDash('reviewMistakes')}
            </ButtonLink>
          </div>
          {requestError}
        </div>
      </StackCard>
    );
  }

  const isAnswerKnown = revealedCorrectIndex !== null;
  const clock = timeLeft !== null ? formatTime(timeLeft) : '--:--';

  const optionState = (index: number): OptionState => {
    if (submitResult || isAnswerKnown) {
      if (index === revealedCorrectIndex) return 'correct';
      if (submitResult && !submitResult.revealedAnswer && index === selectedOption) return 'wrong';
      return 'dim';
    }
    if (isExpired) return 'dim';
    return index === selectedOption ? 'selected' : 'idle';
  };

  return (
    <StackCard>
      <MilestoneModal streak={milestone} onClose={() => setMilestone(null)} />
      <div className="flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            <Tag>{drop.category}</Tag>
            <Tag>{commonT(drop.difficulty)}</Tag>
            <Tag>{t('pointsValue', { count: drop.pointsValue })}</Tag>
          </div>
          {!submitResult && (
            <span role="timer" aria-label={t('timeLeftA11y', { time: clock })} className="inline-flex items-center gap-2 font-display text-[22px] font-bold tabular-nums text-hot">
              <Timer className="h-5 w-5" aria-hidden="true" />
              {clock}
            </span>
          )}
        </div>

        {isExpired && !submitResult && (
          <div role="status" className="flex flex-col gap-3 rounded-option bg-hot-soft p-4">
            <p className="font-semibold text-hot">{t('expired')}</p>
            <div>{requestDrop}</div>
            {requestError}
          </div>
        )}

        {!revealed ? (
          !isExpired && (
            <div className={cx(body, 'py-6 sm:!min-h-[240px]')}>
              <H2 className="text-2xl sm:text-[28px]">{t('newQuestionWaiting')}</H2>
              <p className="max-w-[52ch] text-mute">{t('revealNote')}</p>
              <div>
                <Button icon={Eye} onClick={handleRevealQuestion} disabled={revealQuestionLoading}>
                  {revealQuestionLoading ? t('revealLoading') : t('revealQuestion')}
                </Button>
              </div>
            </div>
          )
        ) : (
          <>
            <div role="heading" aria-level={2} className="font-display text-[22px] font-semibold leading-tight sm:text-[26px]">
              <MarkdownContent>{drop.questionText}</MarkdownContent>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2">
              {drop.options.map((opt, index) => {
                const state = optionState(index);
                return (
                  <OptionButton key={opt.id} index={index} state={state} correctLabel={t('correctLabel')} wrongLabel={t('yourAnswerLabel')} aria-pressed={submitResult || isAnswerKnown ? undefined : index === selectedOption} disabled={isExpired || submitting || submitResult !== null || isAnswerKnown} onClick={() => setSelectedOption(index)}>
                    <MarkdownContent inline>{opt.text}</MarkdownContent>
                  </OptionButton>
                );
              })}
            </div>

            {hintText && !submitResult && (
              <div className="flex gap-2.5 rounded-option bg-sunk px-4 py-3 text-[15px]">
                <Lightbulb className="mt-0.5 h-[18px] w-[18px] shrink-0 text-hot" aria-hidden="true" />
                <div className="min-w-0">
                  <MarkdownContent>{hintText}</MarkdownContent>
                  {hintCostDeducted !== null && <p className="mt-1 text-mute">{t('hintCostNote', { count: hintCostDeducted })}</p>}
                </div>
              </div>
            )}

            {!submitResult && !isExpired && !isAnswerKnown && (
              <div className="flex flex-wrap gap-2.5">
                <Button className="!px-[22px]" onClick={() => handleSubmit()} disabled={selectedOption === null || submitting}>
                  {submitting ? t('submitting') : t('submitAnswer')}
                </Button>
                {!hintText && (
                  <Button kind="line" icon={Lightbulb} onClick={handleHint} disabled={hintLoading}>
                    {hintLoading ? t('hintLoading') : t('hintCost', { pts: drop.hintCost })}
                  </Button>
                )}
                {!drop.revealedAnswer && (
                  <Button kind="line" icon={Eye} onClick={handleReveal} disabled={revealLoading}>
                    {revealLoading ? t('revealLoading') : t('showAnswer')}
                  </Button>
                )}
              </div>
            )}

            {/* The API only closes a drop once an answer is submitted, so a revealed one needs this last step. */}
            {!submitResult && !isExpired && isAnswerKnown && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-[18px]">
                <p className="text-mute">{t('answerRevealedNotice')}</p>
                <Button onClick={() => handleSubmit(revealedCorrectIndex)} disabled={submitting}>
                  {submitting ? t('submitting') : t('closeDrop')}
                </Button>
              </div>
            )}

            {submitResult && (
              <div aria-live="polite" className="flex flex-col gap-3.5 border-t border-line pt-[18px]">
                <div className="flex flex-wrap items-baseline gap-x-3.5 gap-y-1">
                  <strong className={cx('font-display text-2xl font-bold', submitResult.isCorrect ? 'text-accent' : 'text-bad')}>{submitResult.revealedAnswer ? t('resultRevealed') : submitResult.isCorrect ? t('resultCorrect') : t('resultIncorrect')}</strong>
                  <span className="font-semibold">{t('pointsAwarded', { count: submitResult.pointsAwarded })}</span>
                  <span className="text-mute">{submitResult.newStreak > 0 ? t('streakNow', { count: submitResult.newStreak }) : t('streakReset')}</span>
                </div>
                {submitResult.explanation && (
                  <div className="max-w-[65ch] text-mute">
                    <MarkdownContent>{submitResult.explanation}</MarkdownContent>
                  </div>
                )}
                <div className="flex flex-wrap gap-2.5">
                  <ShareCardButton data={{ streak: submitResult.newStreak, totalScore: submitResult.newTotalScore, pointsAwarded: submitResult.pointsAwarded, category: submitResult.category ?? drop.category, isCorrect: submitResult.isCorrect }} />
                  <Button
                    kind="line"
                    onClick={() => {
                      resetState();
                      fetchActiveDrop();
                    }}
                  >
                    {t('checkNextDrop')}
                  </Button>
                  {requestDrop}
                </div>
                {requestError}
              </div>
            )}
          </>
        )}
      </div>
    </StackCard>
  );
}
