'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useMutation, useQuery } from '@tanstack/react-query';
import { CircleCheckBig } from 'lucide-react';
import { toast } from 'sonner';
import type { PracticeResult } from '@trivioq/shared-types';
import { api } from '@/lib/queries';
import { MarkdownContent } from '@/components/markdown-content';
import { Button, ButtonLink, Card, EmptyState, H2, OptionButton, Page, PageHeader, Skeleton, Tag, cx, type OptionState } from '@/components/ui';

/** Re-quiz past incorrect answers. No points, no stat changes. */
export function ReviewView() {
  const t = useTranslations('review');
  const tc = useTranslations('common');
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [result, setResult] = useState<PracticeResult | null>(null);
  const [score, setScore] = useState(0);

  const { data: questions, isLoading, isError, refetch } = useQuery({ queryKey: ['mistakes'], queryFn: api.mistakes });

  const check = useMutation({
    mutationFn: ({ questionId, option }: { questionId: string; option: number }) => api.practice(questionId, option),
    onSuccess: (r) => {
      setResult(r);
      if (r.isCorrect) setScore((s) => s + 1);
    },
    onError: () => {
      setSelected(null);
      toast.error(t('checkFailed'));
    },
  });

  const restart = () => {
    setIndex(0);
    setScore(0);
    setSelected(null);
    setResult(null);
    refetch();
  };

  const shell = (children: React.ReactNode) => (
    <Page className="max-w-[856px]">
      <PageHeader title={t('title')} sub={t('subtitle')} />
      {children}
    </Page>
  );
  const toHistory = (
    <ButtonLink href="/history" kind="line">
      {t('back')}
    </ButtonLink>
  );

  if (isLoading) return shell(<Skeleton className="h-[420px]" />);
  if (isError)
    return shell(
      <EmptyState
        title={t('error')}
        action={
          <Button kind="line" onClick={() => refetch()}>
            {tc('retry')}
          </Button>
        }
      />,
    );
  if (!questions || questions.length === 0) return shell(<EmptyState icon={CircleCheckBig} title={t('emptyTitle')} body={t('emptyBody')} action={toHistory} />);

  const total = questions.length;
  const finished = index >= total;
  const progress = (
    <div className="flex flex-col gap-2.5">
      <div aria-hidden="true" className="flex gap-1.5">
        {questions.map((item, i) => (
          <span key={item.questionId} className={cx('h-2.5 flex-1 rounded', i < index || (i === index && result) ? 'bg-action' : 'bg-line')} />
        ))}
      </div>
      <p aria-live="polite" className="text-[15px] text-mute">
        {finished ? t('allDone', { count: total }) : t('progress', { current: index + 1, total })}
      </p>
    </div>
  );

  if (finished) {
    return shell(
      <>
        {progress}
        <Card className="flex flex-col items-start gap-3.5 sm:!p-8">
          <CircleCheckBig className="h-10 w-10 text-accent" aria-hidden="true" />
          <H2 className="text-[28px]">{t('doneTitle')}</H2>
          <p className="text-lg text-mute">{t('doneBody', { score, total })}</p>
          <div className="flex flex-wrap gap-2.5">
            <Button onClick={restart}>{t('again')}</Button>
            {toHistory}
          </div>
        </Card>
      </>,
    );
  }

  const q = questions[index];
  const optionState = (i: number): OptionState => {
    if (!result) return i === selected ? 'selected' : 'idle';
    if (i === result.correctOptionIndex) return 'correct';
    return i === selected ? 'wrong' : 'dim';
  };

  return shell(
    <>
      {progress}
      <Card className="flex flex-col gap-5 sm:!p-8">
        <div className="flex flex-wrap gap-2">
          <Tag>{q.category}</Tag>
          <Tag>{tc(q.difficulty.toLowerCase() as typeof q.difficulty)}</Tag>
        </div>
        <div role="heading" aria-level={2} className="font-display text-2xl font-semibold leading-tight sm:text-[28px]">
          <MarkdownContent>{q.questionText}</MarkdownContent>
        </div>
        <div className="flex flex-col gap-2.5">
          {q.options.map((o, i) => (
            <OptionButton
              key={o.id}
              index={i}
              state={optionState(i)}
              correctLabel={t('correct')}
              wrongLabel={t('yourAnswer')}
              disabled={!!result || check.isPending}
              onClick={() => {
                setSelected(i);
                check.mutate({ questionId: q.questionId, option: i });
              }}
            >
              <MarkdownContent inline>{o.text}</MarkdownContent>
            </OptionButton>
          ))}
        </div>
        {result && (
          <div aria-live="polite" className="flex flex-col items-start gap-3.5 border-t border-line pt-[18px]">
            <strong className={cx('font-display text-2xl font-bold', result.isCorrect ? 'text-accent' : 'text-bad')}>{result.isCorrect ? t('correct') : t('incorrect')}</strong>
            {result.explanation && (
              <div className="max-w-[65ch] text-mute">
                <MarkdownContent>{result.explanation}</MarkdownContent>
              </div>
            )}
            <Button
              onClick={() => {
                setIndex((n) => n + 1);
                setSelected(null);
                setResult(null);
              }}
            >
              {index + 1 < total ? t('next') : t('finish')}
            </Button>
          </div>
        )}
      </Card>
    </>,
  );
}
