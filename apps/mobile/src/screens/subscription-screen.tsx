import React, { useState, useCallback } from 'react';
import { View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import apiClient from '../api/client';
import { toast } from 'sonner-native';
import { useTheme } from '../context/ThemeContext';
import { CircleAlert, CircleUserRound, Gem, Minus, Plus, UserPlus } from '../components/icons';
import { Button, Card, EmptyState, IconButton, IconTile, Screen, SkeletonList, Text } from '../components/ui';

// ── Types ─────────────────────────────────────────────────────────────────────

type SubscriptionStatus = 'PREMIUM' | 'PLUS' | 'FREE' | 'TRIAL';

interface SubscriptionData {
  currentStatus: SubscriptionStatus;
  subscriptionExpiresAt: string | null;
  onDemandTokensAvailable: number;
  userTimezone: string;
  isAutoRenewalEnabled: boolean;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function formatDate(iso: string | null, locale: string, fallback: string): string {
  if (!iso) return fallback;
  return new Date(iso).toLocaleDateString(locale, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

// ── Stepper ───────────────────────────────────────────────────────────────────

function Stepper({ value, min, max, onChange }: { value: number; min: number; max: number; onChange: (v: number) => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const box = { borderWidth: 1, borderColor: colors.control, backgroundColor: colors.surface, width: 48, height: 48 };
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <IconButton icon={Minus} tone="ink" label={t('subscription.vault.oneLess')} style={box} disabled={value <= min} onPress={() => onChange(Math.max(min, value - 1))} />
      <Text variant="h2" center accessibilityLiveRegion="polite" style={{ minWidth: 56 }}>
        {value}
      </Text>
      <IconButton icon={Plus} tone="ink" label={t('subscription.vault.oneMore')} style={box} disabled={value >= max} onPress={() => onChange(Math.min(max, value + 1))} />
    </View>
  );
}

// ── Screen ────────────────────────────────────────────────────────────────────

export default function SubscriptionScreen({ navigation }: any) {
  const queryClient = useQueryClient();
  const { t, i18n } = useTranslation();
  const [daysToActivate, setDaysToActivate] = useState(1);
  const [activating, setActivating] = useState(false);

  const { data, isLoading, isError, refetch } = useQuery<SubscriptionData>({
    queryKey: ['subscriptionStatus'],
    queryFn: async () => {
      const res = await apiClient.get('/v1/subscriptions/status');
      return res.data;
    },
  });

  const handleActivate = useCallback(async () => {
    if (!data || daysToActivate < 1) return;
    setActivating(true);
    try {
      await apiClient.post('/v1/subscriptions/activate-vault', { daysToActivate });
      toast.success(t('subscription.vaultActivatedToast', { count: daysToActivate }));
      setDaysToActivate(1);
      queryClient.invalidateQueries({ queryKey: ['subscriptionStatus'] });
    } catch {
      toast.error(t('subscription.activateFailed'));
    } finally {
      setActivating(false);
    }
  }, [data, daysToActivate, queryClient, t]);

  if (isLoading) return <SkeletonList count={2} itemHeight={190} />;

  if (isError || !data) {
    return (
      <Screen>
        <EmptyState icon={CircleAlert} tone="bad" title={t('subscription.loadError')}>
          <Button kind="line" label={t('common.retry')} onPress={() => refetch()} />
        </EmptyState>
      </Screen>
    );
  }

  const { currentStatus, subscriptionExpiresAt, onDemandTokensAvailable, isAutoRenewalEnabled } = data;
  const isPremium = currentStatus === 'PREMIUM';
  const isFree = currentStatus === 'FREE';
  const banked = onDemandTokensAvailable;
  const date = formatDate(subscriptionExpiresAt, i18n.language, t('common.dashPlaceholder'));

  return (
    <Screen>
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <IconTile icon={isFree ? CircleUserRound : Gem} tone={isFree ? 'plain' : 'tileB'} size={46} />
          <View style={{ flex: 1 }}>
            <Text variant="small" tone="mute">
              {t('subscription.currentPlan')}
            </Text>
            <Text variant="h2" header>
              {t(`subscription.tiers.${currentStatus.toLowerCase()}`)}
            </Text>
          </View>
        </View>
        {/* Free-only release: no in-app or web purchase path (App Store guideline 3.1.1).
            Plus days are earned through the vault, so point users at referrals instead. */}
        {isFree ? (
          <>
            <Text tone="mute">{t('subscription.earnHint')}</Text>
            <Button kind="line" icon={UserPlus} label={t('subscription.inviteFriends')} onPress={() => navigation.getParent()?.navigate('Friends')} />
          </>
        ) : (
          <Text tone="mute">{t(isPremium && isAutoRenewalEnabled ? 'subscription.renewsOn' : 'subscription.endsOn', { date })}</Text>
        )}
      </Card>

      <Card>
        <Text variant="h3" header>
          {t('subscription.vault.title')}
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 9 }}>
          <Text variant="number">{banked}</Text>
          <Text variant="strong" tone="mute">
            {t('subscription.vault.daysBanked', { count: banked })}
          </Text>
        </View>
        <Text tone="mute">{isPremium ? t('subscription.vault.safelyBanked') : t('subscription.vault.desc')}</Text>

        {!isPremium && banked > 0 && (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text variant="smallStrong">{t('subscription.vault.daysToActivate')}</Text>
              <Stepper value={daysToActivate} min={1} max={banked} onChange={setDaysToActivate} />
            </View>
            <Button label={t('subscription.vault.activateButton', { count: daysToActivate })} onPress={handleActivate} busy={activating} />
          </>
        )}
      </Card>
    </Screen>
  );
}
