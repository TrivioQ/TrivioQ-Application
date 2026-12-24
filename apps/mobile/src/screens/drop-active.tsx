import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { View, ActivityIndicator, Animated } from 'react-native';
import * as Haptics from 'expo-haptics';
import { ConfirmProvider, useConfirm } from '../components/confirm-modal';
import { toast } from 'sonner-native';
import { useTranslation } from 'react-i18next';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../context/auth-context';
import apiClient from '../api/client';
import { QuestionDropPayload, SubmitAnswerResult, reachedStreakMilestone } from '@trivioq/shared-types';
import { MilestoneModal } from '../components/milestone-modal';
import { ShareCardButton } from '../components/share-card';
import { PaywallDialog } from '../components/paywall-dialog';
import { Clock3, Eye, Flame, Lightbulb, Timer, X, Zap } from '../components/icons';
import { Button, Card, EmptyState, IconButton, Notice, OptionButton, Screen, StackCard, Tag, Text, type OptionState } from '../components/ui';
import { queryKeys } from '../api/queries';
import { MarkdownText } from '../components/markdown-text';
import { useTheme } from '../context/ThemeContext';
import { fonts } from '../theme/fonts';
import { formatCountdown } from '../lib/format';

// A drop can only be hinted / revealed / answered once, so the key is deterministic per (action, drop):
// if a flaky connection makes the request retry, the server replays the first result instead of
// applying it twice (e.g. charging the hint cost twice). See apps/api middleware/idempotency.ts.
const dropKey = (action: string, dropId: string) => ({ 'Idempotency-Key': `${action}:${dropId}` });

// ── Answer option with a staggered entrance and a small press animation ───────

function AnimatedOption({ option, index, disabled, onPress, state }: { option: { id: string; text: string }; index: number; disabled: boolean; onPress: () => void; state: OptionState }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const entranceAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.spring(entranceAnim, { toValue: 1, delay: index * 60, tension: 80, friction: 12, useNativeDriver: true }).start();
  }, []);

  const scaleTo = (toValue: number) => Animated.spring(scaleAnim, { toValue, useNativeDriver: true, tension: 300 }).start();

  return (
    <Animated.View style={{ opacity: entranceAnim, transform: [{ scale: scaleAnim }, { translateY: entranceAnim.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] }}>
      <OptionButton
        index={index}
        state={state}
        correctLabel={t('drop.correctLabel')}
        wrongLabel={t('drop.yourAnswerLabel')}
        accessibilityLabel={`${t('drop.optionLabel', { n: index + 1 })}: ${option.text}${state === 'correct' ? `, ${t('drop.correctOption')}` : state === 'wrong' ? `, ${t('drop.yourWrongOption')}` : ''}`}
        disabled={disabled}
        onPress={onPress}
        onPressIn={() => scaleTo(0.98)}
        onPressOut={() => scaleTo(1)}
      >
        <MarkdownText option color={state === 'dim' ? colors.mute : colors.ink}>
          {option.text}
        </MarkdownText>
      </OptionButton>
    </Animated.View>
  );
}

// ── Main Screen ───────────────────────────────────────────────────────────────

/**
 * This screen is presented as a modal, and iOS won't show the app-level confirm dialog underneath it.
 * It gets its own provider so "Hint" and "Show answer" can ask from inside the modal.
 */
export default function DropActive(props: any) {
  return (
    <ConfirmProvider>
      <DropActiveContent {...props} />
    </ConfirmProvider>
  );
}

function DropActiveContent({ navigation }: any) {
  const { t } = useTranslation();
  const { userId } = useAuth();
  const queryClient = useQueryClient();
  const confirm = useConfirm();

  // This modal covers every tab, so it has to close before another tab can be seen.
  const openPlan = () => {
    const tabs = navigation.getParent();
    navigation.popToTop();
    tabs?.navigate('Profile', { screen: 'Subscription', initial: false });
  };
  const { colors } = useTheme();

  // The modal has no back button on iOS, only the swipe.
  useLayoutEffect(() => {
    navigation.setOptions({ headerRight: () => <IconButton icon={X} label={t('common.close')} tone="ink" onPress={() => navigation.goBack()} /> });
  }, [navigation, t]);

  const [isRevealed, setIsRevealed] = useState(false);
  const [timeLeft, setTimeLeft] = useState<number | null>(null);
  const [isExpired, setIsExpired] = useState(false);

  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [answerResult, setAnswerResult] = useState<SubmitAnswerResult | null>(null);
  const [milestone, setMilestone] = useState<number | null>(null);
  const [isPaywallVisible, setIsPaywallVisible] = useState(false);

  const [hintText, setHintText] = useState<string | null>(null);
  const [hintCostDeducted, setHintCostDeducted] = useState<number | null>(null);
  const [revealedCorrectIndex, setRevealedCorrectIndex] = useState<number | null>(null);

  const onDemandMutation = useMutation({
    mutationFn: async () => {
      const response = await apiClient.post('/v1/drops/on-demand');
      return response.data;
    },
    onSuccess: () => {
      setIsRevealed(false);
      setTimeLeft(null);
      setIsExpired(false);
      setSelectedOption(null);
      setAnswerResult(null);
      setAnsweredDrop(null);
      setHintText(null);
      setHintCostDeducted(null);
      setRevealedCorrectIndex(null);
      queryClient.invalidateQueries({ queryKey: queryKeys.activeDrop });
      queryClient.invalidateQueries({ queryKey: queryKeys.today });
    },
    onError: (err: any) => {
      if (err.response?.data?.code === 'UPGRADE_REQUIRED') {
        setIsPaywallVisible(true);
      } else {
        console.error('Failed to request drop:', err.response?.data || err.message);
        toast.error(err.response?.data?.error || t('home.requestFailed'));
      }
    },
  });

  const {
    data: activeDrop,
    isLoading,
    isError,
  } = useQuery<QuestionDropPayload | null>({
    queryKey: [...queryKeys.activeDrop, userId],
    queryFn: async () => {
      try {
        const response = await apiClient.get('/v1/drops/active');
        if (response.status === 204 || !response.data || Object.keys(response.data).length === 0) {
          return null;
        }
        return response.data as QuestionDropPayload;
      } catch (error: any) {
        if (error.response?.status === 404) return null;
        throw new Error(t('drop.networkError'));
      }
    },
  });
  // Answering closes the drop, so the refetch above comes back empty. Keep the answered one for the result.
  const [answeredDrop, setAnsweredDrop] = useState<QuestionDropPayload | null>(null);
  const data = answeredDrop ?? activeDrop;

  // Restore hint placeholder if hint was already used in a prior session
  useEffect(() => {
    if (data?.usedHint && !hintText) {
      setHintText(t('drop.hintUsed'));
    }
  }, [data?.usedHint]);

  // Restore revealed state if question was already revealed in a prior session
  useEffect(() => {
    if (data?.answerDeadline) setIsRevealed(true);
  }, [data?.answerDeadline]);

  const hintMutation = useMutation({
    mutationFn: async () => {
      const response = await apiClient.post(`/v1/drops/${data!.dropId}/hint`, undefined, { headers: dropKey('hint', data!.dropId) });
      return response.data;
    },
    onSuccess: (result) => {
      setHintText(result.hintText);
      setHintCostDeducted(result.hintCost);
      queryClient.invalidateQueries({ queryKey: ['userMe'] });
    },
    onError: (err: any) => {
      const message = err.response?.data?.error || t('drop.errorFetchingHint');
      toast.error(message);
    },
  });

  const revealQuestionMutation = useMutation({
    mutationFn: async () => {
      const response = await apiClient.post(`/v1/drops/${data!.dropId}/reveal-question`, undefined, { headers: dropKey('reveal-question', data!.dropId) });
      return response.data;
    },
    onSuccess: (result) => {
      if (result.answerDeadline) {
        setTimeLeft(Math.max(0, Math.floor((result.answerDeadline - Date.now()) / 1000)));
      }
      setIsRevealed(true);
      queryClient.invalidateQueries({ queryKey: queryKeys.activeDrop });
    },
    onError: (err: any) => {
      const message = err.response?.data?.error || t('drop.errorRevealingQuestion');
      toast.error(message);
    },
  });

  const revealMutation = useMutation({
    mutationFn: async () => {
      const response = await apiClient.post(`/v1/drops/${data!.dropId}/reveal-answer`, undefined, { headers: dropKey('reveal-answer', data!.dropId) });
      return response.data;
    },
    onSuccess: (result) => {
      setRevealedCorrectIndex(result.correctOptionIndex);
    },
    onError: (err: any) => {
      const message = err.response?.data?.error || t('drop.errorRevealingAnswer');
      toast.error(message);
    },
  });

  const submitMutation = useMutation({
    mutationFn: async (optionIndex: number) => {
      const response = await apiClient.post(`/v1/drops/${data!.dropId}/submit`, { selectedOptionIndex: optionIndex }, { headers: dropKey('submit', data!.dropId) });
      return response.data;
    },
    onSuccess: (result: SubmitAnswerResult) => {
      setAnswerResult(result);
      setAnsweredDrop(data ?? null);
      setMilestone(result.isCorrect ? reachedStreakMilestone(result.newStreak) : null);
      for (const key of [queryKeys.me, queryKeys.today, queryKeys.activeDrop, ['dropHistory'], ['scoreHistory'], ['leaderboard'], ['leaderboardMe'], queryKeys.mistakes]) {
        queryClient.invalidateQueries({ queryKey: key });
      }
      // Haptic feedback on answer result
      if (result.isCorrect) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } else {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      }
    },
    onError: (err: any) => {
      setSelectedOption(null); // let the user tap again
      toast.error(err.response?.data?.error || t('drop.errorSubmitting'));
    },
  });

  const effectiveDeadline: number | null = data?.answerDeadline ?? data?.expiresAt ?? null;

  useEffect(() => {
    if (!effectiveDeadline || answerResult) return;

    const interval = setInterval(() => {
      const now = Date.now();
      const diff = Math.max(0, Math.floor((effectiveDeadline - now) / 1000));
      setTimeLeft(diff);
      if (diff === 0) {
        setIsExpired(true);
        clearInterval(interval);
      }
    }, 1000);

    const diff = Math.max(0, Math.floor((effectiveDeadline - Date.now()) / 1000));
    setTimeLeft(diff);
    if (diff === 0) setIsExpired(true);

    return () => clearInterval(interval);
  }, [effectiveDeadline, answerResult]);

  if (isLoading) {
    return (
      <Screen contentContainerStyle={{ alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" color={colors.accent} />
        <Text tone="mute">{t('drop.loading')}</Text>
      </Screen>
    );
  }

  if (!data) {
    return (
      <Screen>
        <EmptyState icon={Clock3} title={isError ? t('drop.loadFailed') : t('drop.noDrops')} body={isError ? t('drop.networkError') : t('drop.noDropsBody')}>
          <Button kind="line" label={isError ? t('common.retry') : t('drop.backToToday')} onPress={() => (isError ? queryClient.invalidateQueries({ queryKey: queryKeys.activeDrop }) : navigation.goBack())} />
        </EmptyState>
      </Screen>
    );
  }

  const handleSelectOption = (index: number) => {
    if (isExpired || submitMutation.isPending || answerResult) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSelectedOption(index);
    submitMutation.mutate(index);
  };

  const handleHint = async () => {
    if (data.usedHint || hintText) return;
    const ok = await confirm({
      title: t('drop.hintAlertTitle'),
      message: t('drop.hintAlertBody', { cost: data.hintCost }),
      confirmLabel: t('drop.getHint'),
    });
    if (ok) hintMutation.mutate();
  };

  const handleRevealAnswer = async () => {
    if (revealedCorrectIndex !== null || answerResult) return;
    const ok = await confirm({
      title: t('drop.revealAlertTitle'),
      message: t('drop.revealAlertBody'),
      confirmLabel: t('drop.revealAlertConfirm'),
      isDestructive: true,
    });
    if (ok) revealMutation.mutate();
  };

  const isAnswerKnown = revealedCorrectIndex !== null;
  const clock = timeLeft !== null ? formatCountdown(timeLeft) : '--:--';
  const requestNext = <Button kind="line" icon={Zap} label={onDemandMutation.isPending ? t('drop.requesting') : t('drop.requestNext')} busy={onDemandMutation.isPending} onPress={() => onDemandMutation.mutate()} />;

  const optionState = (index: number): OptionState => {
    if (answerResult) return index === answerResult.correctOptionIndex ? 'correct' : index === selectedOption && !answerResult.revealedAnswer ? 'wrong' : 'dim';
    if (isAnswerKnown) return index === revealedCorrectIndex ? 'correct' : 'dim';
    if (isExpired) return 'dim';
    return index === selectedOption ? 'selected' : 'idle';
  };

  const tags = (
    <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
      <Tag label={data.category} />
      <Tag label={t(`common.${data.difficulty}`)} />
      <Tag label={t('drop.worth', { count: data.pointsValue })} />
    </View>
  );

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
        {tags}
        {!answerResult && (
          <View accessible accessibilityRole="timer" accessibilityLabel={t('drop.timeLeftA11y', { time: clock })} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Timer size={22} color={colors.hot} />
            <Text tone="hot" style={{ fontFamily: fonts.displayBold, fontSize: 26, lineHeight: 30, fontVariant: ['tabular-nums'] }}>
              {clock}
            </Text>
          </View>
        )}
      </View>

      {isExpired && !answerResult && (
        <Notice tone="hot" icon={Clock3} accessibilityRole="alert" style={{ alignItems: 'flex-start' }}>
          <Text variant="strong" tone="hot">
            {t('drop.expired')}
          </Text>
          <Text variant="small" tone="hot">
            {t('drop.expiredBody')}
          </Text>
        </Notice>
      )}

      {!isRevealed ? (
        isExpired ? (
          requestNext
        ) : (
          <StackCard>
            <View style={{ gap: 6, paddingVertical: 14 }}>
              <Text variant="h1" header>
                {t('drop.mysteryTitle')}
              </Text>
              <Text tone="mute">{t('drop.revealNote')}</Text>
            </View>
            <Button
              icon={Eye}
              label={t('drop.revealQuestion')}
              busy={revealQuestionMutation.isPending}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                revealQuestionMutation.mutate();
              }}
            />
          </StackCard>
        )
      ) : (
        <>
          <MarkdownText display>{data.questionText}</MarkdownText>

          {/* Tapping an option submits it. */}
          <View style={{ gap: 10 }}>
            {data.options.map((option, index) => (
              <AnimatedOption key={option.id} option={option} index={index} state={optionState(index)} disabled={isExpired || submitMutation.isPending || answerResult !== null || isAnswerKnown} onPress={() => handleSelectOption(index)} />
            ))}
          </View>

          {submitMutation.isPending && !isAnswerKnown && <ActivityIndicator color={colors.accent} accessibilityLabel={t('drop.submitting')} />}

          {hintText && !answerResult && (
            <Notice icon={Lightbulb}>
              <MarkdownText scale={0.95}>{hintText}</MarkdownText>
              {hintCostDeducted != null && (
                <Text variant="small" tone="mute">
                  {t('drop.hintCostNote', { count: hintCostDeducted })}
                </Text>
              )}
            </Notice>
          )}

          {!answerResult && !isExpired && !isAnswerKnown && (
            <View style={{ gap: 10 }}>
              {!hintText && !data.usedHint && <Button kind="line" icon={Lightbulb} label={t('drop.hintButton', { count: data.hintCost })} busy={hintMutation.isPending} disabled={submitMutation.isPending} onPress={handleHint} />}
              {!data.revealedAnswer && <Button kind="line" icon={Eye} label={t('drop.showAnswer')} busy={revealMutation.isPending} disabled={submitMutation.isPending} onPress={handleRevealAnswer} />}
            </View>
          )}

          {/* Shown in an earlier visit: the API doesn't send the answer again. */}
          {data.revealedAnswer && !isAnswerKnown && !answerResult && !isExpired && (
            <Notice icon={Eye}>
              <Text variant="small" tone="mute">
                {t('drop.revealedEarlier')}
              </Text>
            </Notice>
          )}

          {/* The API only closes a drop once an answer is submitted, so a shown one needs this last step. */}
          {isAnswerKnown && !answerResult && !isExpired && (
            <Card>
              <Text tone="mute" accessibilityLiveRegion="polite">
                {t('drop.revealedBanner')}
              </Text>
              <Button label={t('drop.closeDrop')} busy={submitMutation.isPending} onPress={() => handleSelectOption(revealedCorrectIndex)} />
            </Card>
          )}

          {isExpired && !answerResult && requestNext}

          {answerResult && (
            <Card accessibilityLiveRegion="polite" style={{ gap: 14 }}>
              <View style={{ gap: 6 }}>
                <Text variant="h1" header tone={answerResult.revealedAnswer ? 'ink' : answerResult.isCorrect ? 'accent' : 'bad'}>
                  {answerResult.revealedAnswer ? t('drop.answerWasRevealed') : answerResult.isCorrect ? t('drop.correct') : t('drop.incorrect')}
                </Text>
                <Text variant="strong">
                  {answerResult.pointsAwarded > 0 ? t('drop.points', { count: answerResult.pointsAwarded }) : t('drop.zeroPoints')}
                  <Text tone="mute">{`  ${t('drop.totalNow', { total: answerResult.newTotalScore.toLocaleString() })}`}</Text>
                </Text>
                {answerResult.newStreak > 0 ? (
                  <View style={{ flexDirection: 'row' }}>
                    <Tag icon={Flame} tone="hot" label={t('drop.streakNow', { count: answerResult.newStreak })} />
                  </View>
                ) : (
                  <Text variant="small" tone="mute">
                    {t('drop.streakReset')}
                  </Text>
                )}
              </View>

              {answerResult.explanation && (
                <MarkdownText color={colors.mute} scale={0.95}>
                  {answerResult.explanation}
                </MarkdownText>
              )}

              <View style={{ gap: 10 }}>
                <Button label={t('drop.backToToday')} onPress={() => navigation.goBack()} />
                {requestNext}
                <ShareCardButton data={{ streak: answerResult.newStreak, totalScore: answerResult.newTotalScore, pointsAwarded: answerResult.pointsAwarded, category: answerResult.category ?? data.category, isCorrect: answerResult.isCorrect }} />
              </View>
            </Card>
          )}
        </>
      )}

      <MilestoneModal streak={milestone} visible={milestone !== null} onClose={() => setMilestone(null)} />
      <PaywallDialog visible={isPaywallVisible} onClose={() => setIsPaywallVisible(false)} onSeePlan={openPlan} />
    </Screen>
  );
}
