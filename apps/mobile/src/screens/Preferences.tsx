import React, { useState, useEffect } from 'react';
import { Switch, View } from 'react-native';
import { toast } from 'sonner-native';
import { useTranslation } from 'react-i18next';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { MIN_CATEGORIES, localHHMMToUtc, windowIsoToLocalHHMM, type NotificationPreferences } from '@trivioq/shared-types';
import { useTheme, Theme } from '../context/ThemeContext';
import { api, queryKeys, useMe } from '../api/queries';
import { TimePickerField } from '../components/time-picker-field';
import { CategoryPicker } from '../components/category-picker';
import { Moon, Smartphone, Sun } from '../components/icons';
import { Button, Card, Field, Screen, SegmentedControl, Skeleton, SkeletonList, Text } from '../components/ui';
import { PushNotificationSettings } from '../components/push-notification-settings';

const NOTIFICATION_TYPES: (keyof NotificationPreferences)[] = ['triviaDrop', 'streakReminder', 'socialActivity', 'subscriptionReminder', 'offerPromotion'];

export default function Preferences({ navigation }: any) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { theme, setTheme, colors } = useTheme();

  const { data: me, isLoading } = useMe();
  const { data: categories } = useQuery({ queryKey: queryKeys.categories, queryFn: api.categories, staleTime: 60 * 60_000 });
  const { data: notifPrefs } = useQuery({ queryKey: queryKeys.notificationPrefs, queryFn: api.notificationPrefs });

  const [displayName, setDisplayName] = useState('');
  const [activeWindowStart, setActiveWindowStart] = useState('09:00');
  const [activeWindowEnd, setActiveWindowEnd] = useState('17:00');
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [categoriesTouched, setCategoriesTouched] = useState(false);

  useEffect(() => {
    if (!me) return;
    setDisplayName(me.displayName ?? '');
    // The API stores the window in UTC; show it in the device's time zone.
    setActiveWindowStart(windowIsoToLocalHHMM(me.activeWindowStart, '09:00'));
    setActiveWindowEnd(windowIsoToLocalHHMM(me.activeWindowEnd, '17:00'));
    setSelectedCategories(Object.keys(me.preferences?.categoryPercentages ?? {}));
    if (me.preferences?.theme && me.preferences.theme !== theme) setTheme(me.preferences.theme as Theme);
  }, [me]);

  const minCategories = Math.min(MIN_CATEGORIES, categories?.length ?? MIN_CATEGORIES);

  const mutation = useMutation({
    mutationFn: api.updatePreferences,
    onSuccess: () => {
      toast.success(t('preferences.successBody'));
      queryClient.invalidateQueries({ queryKey: queryKeys.me });
      queryClient.invalidateQueries({ queryKey: queryKeys.today });
      navigation.goBack();
    },
    onError: (err: any) => toast.error(err.response?.data?.error || t('preferences.updateFailed')),
  });

  const notifMutation = useMutation({
    mutationFn: api.updateNotificationPrefs,
    networkMode: 'always', // run offline too: the outbox queues it
    onMutate: async (patch) => {
      const previous = queryClient.getQueryData<NotificationPreferences>(queryKeys.notificationPrefs);
      queryClient.setQueryData(queryKeys.notificationPrefs, { ...previous, ...patch });
      return { previous };
    },
    onError: (_err, _patch, ctx) => {
      queryClient.setQueryData(queryKeys.notificationPrefs, ctx?.previous);
      toast.error(t('preferences.updateFailed'));
    },
  });

  const handleSave = () => {
    const trimmedName = displayName.trim();
    if (trimmedName && (trimmedName.length < 2 || trimmedName.length > 50)) {
      toast.error(t('preferences.displayNameInvalid'));
      return;
    }
    if (categoriesTouched && selectedCategories.length < minCategories) {
      toast.error(t('categories.minError', { min: minCategories }));
      return;
    }

    // Only the fields this screen owns — the API merges them into the stored preferences.
    mutation.mutate({
      theme,
      activeWindowStart: localHHMMToUtc(activeWindowStart),
      activeWindowEnd: localHHMMToUtc(activeWindowEnd),
      ...(trimmedName ? { displayName: trimmedName } : {}),
      ...(categoriesTouched ? { categoryPercentages: Object.fromEntries(selectedCategories.map((n) => [n, 1 / selectedCategories.length])) } : {}),
    });
  };

  if (isLoading) return <SkeletonList count={4} itemHeight={130} />;

  const toggle = (key: string, label: string, sub: string, value: boolean, onChange: (v: boolean) => void) => (
    <View key={key} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 12 }}>
      <View style={{ flex: 1 }}>
        <Text variant="strong">{label}</Text>
        <Text variant="small" tone="mute">
          {sub}
        </Text>
      </View>
      <Switch accessibilityLabel={label} value={value} onValueChange={onChange} trackColor={{ true: colors.action, false: colors.control }} ios_backgroundColor={colors.control} thumbColor={value ? colors.actionFg : '#FFFFFF'} />
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.ground }}>
      <Screen form>
        <Card>
          <Text variant="h3" header>
            {t('preferences.appearanceHeader')}
          </Text>
          <SegmentedControl
            radio
            value={theme}
            onChange={setTheme}
            options={[
              { value: 'light', label: t('common.light'), icon: Sun },
              { value: 'dark', label: t('common.dark'), icon: Moon },
              { value: 'system', label: t('common.system'), icon: Smartphone },
            ]}
          />
        </Card>

        <Card>
          <Field label={t('preferences.displayNameHeader')} help={t('preferences.displayNameHelp')} value={displayName} onChangeText={setDisplayName} placeholder={me?.username} maxLength={50} />
        </Card>

        <Card>
          <View>
            <Text variant="h3" header>
              {t('preferences.windowHeader')}
            </Text>
            <Text variant="small" tone="mute">
              {t('preferences.windowSub')}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <TimePickerField label={t('preferences.startTime')} value={activeWindowStart} onChange={setActiveWindowStart} />
            <TimePickerField label={t('preferences.endTime')} value={activeWindowEnd} onChange={setActiveWindowEnd} />
          </View>
          <Text variant="caption" tone="mute">
            {t('preferences.windowLocalHint', { tz: Intl.DateTimeFormat().resolvedOptions().timeZone })}
          </Text>
        </Card>

        <Card>
          <Text variant="h3" header>
            {t('preferences.categoriesHeader')}
          </Text>
          {categories ? (
            <CategoryPicker
              options={categories}
              selected={selectedCategories}
              onChange={(names) => {
                setSelectedCategories(names);
                setCategoriesTouched(true);
              }}
            />
          ) : (
            <Skeleton height={200} />
          )}
        </Card>

        <Card>
          <View>
            <Text variant="h3" header>
              {t('preferences.notificationsHeader')}
            </Text>
            <Text variant="small" tone="mute">
              {t('preferences.notificationsSub')}
            </Text>
          </View>
          <PushNotificationSettings />
          {notifPrefs && NOTIFICATION_TYPES.map((key) => toggle(key, t(`preferences.notif.${key}`), t(`preferences.notif.${key}Sub`), !!notifPrefs[key], (v) => notifMutation.mutate({ [key]: v })))}
          {notifPrefs && toggle('email', t('preferences.notif.email'), t('preferences.notif.emailSub'), notifPrefs.enableEmailNotification, (v) => notifMutation.mutate({ enableEmailNotification: v }))}
        </Card>
      </Screen>

      {/* The long category list would otherwise push the button far down the page. */}
      <View style={{ paddingHorizontal: 16, paddingVertical: 10, backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.line }}>
        <Button label={t('preferences.save')} onPress={handleSave} busy={mutation.isPending} />
      </View>
    </View>
  );
}
