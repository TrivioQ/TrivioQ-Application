import React, { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { toast } from 'sonner-native';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery } from '@tanstack/react-query';
import type { PracticeResult } from '@trivioq/shared-types';
import { useTheme } from '../context/ThemeContext';
import { radius } from '../theme/radius';
import { api, queryKeys } from '../api/queries';
import { MarkdownText } from '../components/markdown-text';
import { Check, CircleAlert, Star } from '../components/icons';
import { Button, Card, EmptyState, OptionButton, Screen, SkeletonList, Tag, Text, type OptionState } from '../components/ui';

/**
 * Re-quiz past incorrect answers. Purely for learning: the API awards no points
 * and changes no stats for practice answers.
 */
export default function ReviewMistakesScreen({ navigation }: any) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [result, setResult] = useState<PracticeResult | null>(null);
  const [score, setScore] = useState(0);

  const { data: questions, isLoading, error, refetch } = useQuery({ queryKey: queryKeys.mistakes, queryFn: api.mistakes });

  const check = useMutation({
    mutationFn: ({ questionId, option }: { questionId: string; option: number }) => api.practice(questionId, option),
    onSuccess: (r) => {
      setResult(r);
      if (r.isCorrect) setScore((s) => s + 1);
      Haptics.notificationAsync(r.isCorrect ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error);
    },
    onError: () => {
      setSelected(null);
      toast.error(t('review.checkFailed'));
    },
  });

  if (isLoading) return <SkeletonList count={3} itemHeight={120} />;

  if (error) {
    return (
      <Screen>
        <EmptyState icon={CircleAlert} tone="bad" title={t('review.error')}>
          <Button kind="line" label={t('common.retry')} onPress={() => refetch()} />
        </EmptyState>
      </Screen>
    );
  }

  if (!questions || questions.length === 0) {
    return (
      <Screen>
        <EmptyState icon={Check} title={t('review.emptyTitle')} body={t('review.emptyBody')}>
          <Button kind="line" label={t('review.back')} onPress={() => navigation.goBack()} />
        </EmptyState>
      </Screen>
    );
  }

  const done = index >= questions.length;
  if (done) {
    return (
      <Screen>
        <EmptyState icon={Star} title={t('review.doneTitle')} body={t('review.doneBody', { score, total: questions.length })}>
          <Button
            label={t('review.again')}
            onPress={() => {
              setIndex(0);
              setScore(0);
              setSelected(null);
              setResult(null);
              refetch();
            }}
          />
          <Button kind="line" label={t('review.back')} onPress={() => navigation.goBack()} />
        </EmptyState>
      </Screen>
    );
  }

  const q = questions[index];

  const choose = (option: number) => {
    if (result || check.isPending) return;
    setSelected(option);
    check.mutate({ questionId: q.questionId, option });
  };

  const next = () => {
    setIndex((i) => i + 1);
    setSelected(null);
    setResult(null);
  };

  const optionState = (i: number): OptionState => {
    if (!result) return i === selected ? 'selected' : 'idle';
    return i === result.correctOptionIndex ? 'correct' : i === selected ? 'wrong' : 'dim';
  };

  return (
    <Screen>
      <View style={{ gap: 8 }}>
        <Text variant="smallStrong" accessibilityLiveRegion="polite">
          {t('review.progress', { current: index + 1, total: questions.length })}
        </Text>
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ height: 6, borderRadius: radius.full, backgroundColor: colors.sunk, overflow: 'hidden' }}>
          <View style={{ height: '100%', width: `${((index + (result ? 1 : 0)) / questions.length) * 100}%`, borderRadius: radius.full, backgroundColor: colors.action }} />
        </View>
        <Text variant="small" tone="mute">
          {t('review.noPoints')}
        </Text>
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        <Tag label={q.category} />
        <Tag label={t(`common.${q.difficulty.toLowerCase()}`)} />
      </View>

      <MarkdownText display>{q.questionText}</MarkdownText>

      <View style={{ gap: 10 }}>
        {q.options.map((o, i) => {
          const state = optionState(i);
          return (
            <OptionButton key={o.id} index={i} state={state} correctLabel={t('drop.correctLabel')} wrongLabel={t('drop.yourAnswerLabel')} accessibilityLabel={`${t('drop.optionLabel', { n: i + 1 })}: ${o.text}${state === 'correct' ? `, ${t('drop.correctOption')}` : state === 'wrong' ? `, ${t('drop.yourWrongOption')}` : ''}`} disabled={!!result || check.isPending} onPress={() => choose(i)}>
              <MarkdownText option color={state === 'dim' ? colors.mute : colors.ink}>
                {o.text}
              </MarkdownText>
            </OptionButton>
          );
        })}
      </View>

      {check.isPending && <ActivityIndicator color={colors.accent} />}

      {result && (
        <Card accessibilityLiveRegion="polite">
          <Text variant="h2" header tone={result.isCorrect ? 'accent' : 'bad'}>
            {result.isCorrect ? t('review.correct') : t('review.incorrect')}
          </Text>
          {result.explanation ? <MarkdownText color={colors.mute}>{result.explanation}</MarkdownText> : null}
          <Button label={index + 1 < questions.length ? t('review.next') : t('review.finish')} onPress={next} style={{ marginTop: 4 }} />
        </Card>
      )}
    </Screen>
  );
}
