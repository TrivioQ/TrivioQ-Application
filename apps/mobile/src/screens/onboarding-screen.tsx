import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { toast } from 'sonner-native';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MIN_CATEGORIES, localHHMMToUtc } from '@trivioq/shared-types';
import { useTheme } from '../context/ThemeContext';
import { radius } from '../theme/radius';
import { api, queryKeys } from '../api/queries';
import { CategoryPicker } from '../components/category-picker';
import { TimePickerField, formatHHMM } from '../components/time-picker-field';
import { Bell, Check, Eye, Trophy } from '../components/icons';
import { Button, Card, Checkbox, IconTile, OptionButton, Screen, Skeleton, StackCard, Tag, Text, type OptionState } from '../components/ui';
import { useAuth } from '../context/auth-context';

const STEPS = ['intro', 'sample', 'categories', 'trial', 'window', 'finish'] as const;
type Step = (typeof STEPS)[number];
const SAMPLE_CORRECT_INDEX = 2;

/**
 * First-run setup, shown until `onboardingComplete` is true. Completing it calls
 * POST /v1/onboarding/complete, which saves categories + window and starts the trial.
 */
export default function OnboardingScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { logout } = useAuth();

  const [stepIndex, setStepIndex] = useState(0);
  const [sampleChoice, setSampleChoice] = useState<number | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [trialAccepted, setTrialAccepted] = useState(false);
  const [start, setStart] = useState('09:00');
  const [end, setEnd] = useState('21:00');

  const step: Step = STEPS[stepIndex];
  const { data: categories } = useQuery({ queryKey: queryKeys.categories, queryFn: api.categories, staleTime: 60 * 60_000 });

  // Same default as the web wizard: start with everything selected.
  useEffect(() => {
    if (categories && selected.length === 0) setSelected(categories.map((c) => c.name));
  }, [categories]);

  const minCategories = Math.min(MIN_CATEGORIES, categories?.length ?? MIN_CATEGORIES);

  const complete = useMutation({
    mutationFn: () => api.completeOnboarding({ categoryNames: selected, activeWindowStart: localHHMMToUtc(start), activeWindowEnd: localHHMMToUtc(end), acceptTrial: true }),
    onSuccess: async () => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      // The navigator swaps to the main tabs once `onboardingComplete` flips.
      await queryClient.invalidateQueries({ queryKey: queryKeys.me });
    },
    onError: (err: any) => toast.error(err.response?.data?.error || t('onboarding.submitFailed')),
  });

  const canAdvance = (): string | null => {
    if (step === 'categories' && selected.length < minCategories) return t('categories.minError', { min: minCategories });
    if (step === 'trial' && !trialAccepted) return t('onboarding.trialRequired');
    if (step === 'window' && start === end) return t('onboarding.windowInvalid');
    return null;
  };

  const next = () => {
    const problem = canAdvance();
    if (problem) return toast.error(problem);
    if (step === 'finish') return complete.mutate();
    setStepIndex((i) => i + 1);
  };

  const sampleOptions = [t('onboarding.sample.o1'), t('onboarding.sample.o2'), t('onboarding.sample.o3'), t('onboarding.sample.o4')];

  const heading = (title: string, subtitle: string) => (
    <View style={{ gap: 6 }}>
      <Text variant="h1" header>
        {title}
      </Text>
      <Text tone="mute">{subtitle}</Text>
    </View>
  );

  const checklist = (items: string[]) => (
    <Card>
      {items.map((item) => (
        <View key={item} style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
          <IconTile icon={Check} tone="accent" size={32} />
          <Text variant="strong" style={{ flex: 1 }}>
            {item}
          </Text>
        </View>
      ))}
    </Card>
  );

  const sampleState = (i: number): OptionState => (sampleChoice === null ? 'idle' : i === SAMPLE_CORRECT_INDEX ? 'correct' : i === sampleChoice ? 'wrong' : 'dim');

  return (
    <View style={{ flex: 1, backgroundColor: colors.ground, paddingTop: insets.top + 12 }}>
      <View accessible accessibilityRole="progressbar" accessibilityValue={{ min: 1, max: STEPS.length, now: stepIndex + 1 }} accessibilityLabel={t('onboarding.stepOf', { n: stepIndex + 1, total: STEPS.length })} style={{ flexDirection: 'row', gap: 5, paddingHorizontal: 16 }}>
        {STEPS.map((s, i) => (
          <View key={s} style={{ flex: 1, height: 6, borderRadius: radius.full, backgroundColor: i <= stepIndex ? colors.action : colors.line }} />
        ))}
      </View>

      <Screen key={step} contentContainerStyle={{ paddingTop: 24, gap: 20 }}>
        {step === 'intro' && (
          <>
            {heading(t('onboarding.introTitle'), t('onboarding.introSubtitle'))}
            <StackCard style={{ gap: 20 }}>
              {[
                { icon: Bell, title: t('onboarding.how1Title'), desc: t('onboarding.how1Desc') },
                { icon: Eye, title: t('onboarding.how2Title'), desc: t('onboarding.how2Desc') },
                { icon: Trophy, title: t('onboarding.how3Title'), desc: t('onboarding.how3Desc') },
              ].map((h) => (
                <View key={h.title} style={{ flexDirection: 'row', gap: 14 }}>
                  <IconTile icon={h.icon} tone="accent" size={44} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text variant="h3">{h.title}</Text>
                    <Text variant="small" tone="mute">
                      {h.desc}
                    </Text>
                  </View>
                </View>
              ))}
            </StackCard>
          </>
        )}

        {step === 'sample' && (
          <>
            {heading(t('onboarding.sampleTitle'), t('onboarding.sampleSubtitle'))}
            <StackCard>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                <Tag label={t('onboarding.sample.category')} />
                <Tag label={t('common.easy')} />
                <Tag label={t('drop.worth', { count: 10 })} />
              </View>
              <Text variant="h2">{t('onboarding.sample.question')}</Text>
              <View style={{ gap: 10 }}>
                {sampleOptions.map((o, i) => {
                  const state = sampleState(i);
                  return (
                    <OptionButton
                      key={o}
                      index={i}
                      state={state}
                      correctLabel={t('drop.correctLabel')}
                      wrongLabel={t('drop.yourAnswerLabel')}
                      accessibilityLabel={`${o}${state === 'correct' ? `, ${t('drop.correctOption')}` : state === 'wrong' ? `, ${t('drop.yourWrongOption')}` : ''}`}
                      disabled={sampleChoice !== null}
                      onPress={() => {
                        setSampleChoice(i);
                        Haptics.notificationAsync(i === SAMPLE_CORRECT_INDEX ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error);
                      }}
                    >
                      <Text variant="strong" tone={state === 'dim' ? 'mute' : 'ink'}>
                        {o}
                      </Text>
                    </OptionButton>
                  );
                })}
              </View>
              {sampleChoice !== null && (
                <View accessibilityLiveRegion="polite" style={{ gap: 4 }}>
                  <Text variant="h2" tone={sampleChoice === SAMPLE_CORRECT_INDEX ? 'accent' : 'bad'}>
                    {sampleChoice === SAMPLE_CORRECT_INDEX ? t('drop.correct') : t('drop.incorrect')}
                  </Text>
                  <Text tone="mute">{t('onboarding.sample.explanation')}</Text>
                </View>
              )}
            </StackCard>
          </>
        )}

        {step === 'categories' && (
          <>
            {heading(t('onboarding.categoriesTitle'), t('onboarding.categoriesSubtitle', { min: minCategories }))}
            {categories ? <CategoryPicker options={categories} selected={selected} onChange={setSelected} /> : <Skeleton height={320} />}
          </>
        )}

        {step === 'trial' && (
          <>
            {heading(t('onboarding.trialTitle'), t('onboarding.trialSubtitle'))}
            {checklist([t('onboarding.trialPerk1'), t('onboarding.trialPerk2'), t('onboarding.trialPerk3')])}
            <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: trialAccepted }} accessibilityLabel={t('onboarding.trialAccept')} onPress={() => setTrialAccepted((v) => !v)}>
              <Card style={{ flexDirection: 'row', alignItems: 'center', borderWidth: trialAccepted ? 2 : 1, borderColor: trialAccepted ? colors.accent : colors.control, padding: trialAccepted ? 17 : 18 }}>
                <Checkbox checked={trialAccepted} size={24} />
                <Text variant="strong" style={{ flex: 1 }}>
                  {t('onboarding.trialAccept')}
                </Text>
              </Card>
            </Pressable>
          </>
        )}

        {step === 'window' && (
          <>
            {heading(t('onboarding.windowTitle'), t('onboarding.windowSubtitle'))}
            <Card>
              <View style={{ flexDirection: 'row', gap: 12 }}>
                <TimePickerField label={t('preferences.startTime')} value={start} onChange={setStart} />
                <TimePickerField label={t('preferences.endTime')} value={end} onChange={setEnd} />
              </View>
              <Text variant="caption" tone="mute">
                {t('preferences.windowLocalHint', { tz: Intl.DateTimeFormat().resolvedOptions().timeZone })}
              </Text>
            </Card>
          </>
        )}

        {step === 'finish' && (
          <>
            {heading(t('onboarding.finishTitle'), t('onboarding.finishSubtitle'))}
            {checklist([t('onboarding.summaryCategories', { count: selected.length }), t('onboarding.summaryWindow', { start: formatHHMM(start), end: formatHHMM(end) }), t('onboarding.summaryTrial')])}
          </>
        )}
      </Screen>

      <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingTop: 10, paddingBottom: insets.bottom + 10, backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.line }}>
        {stepIndex > 0 ? <Button kind="line" label={t('onboarding.back')} onPress={() => setStepIndex((i) => i - 1)} disabled={complete.isPending} /> : <Button kind="line" label={t('profile.signOutConfirm')} onPress={() => logout()} />}
        <Button kind={step === 'sample' && sampleChoice === null ? 'line' : 'main'} label={step === 'finish' ? t('onboarding.start') : step === 'sample' && sampleChoice === null ? t('onboarding.skip') : t('onboarding.next')} onPress={next} busy={complete.isPending} style={{ flex: 1 }} />
      </View>
    </View>
  );
}
