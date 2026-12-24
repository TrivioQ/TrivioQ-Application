'use client';

import { useState, useEffect } from 'react';
import { BellOff, BellRing } from 'lucide-react';
import { subscribeToPushNotifications, unsubscribeFromPushNotifications, getPushSubscriptionStatus } from '@/lib/webpush';
import { useTranslations } from 'next-intl';
import { Button } from './ui';

export function WebPushSubscription() {
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [isSupported, setIsSupported] = useState(true);
  const [permission, setPermission] = useState<NotificationPermission>('default');
  const [loading, setLoading] = useState(true);
  const t = useTranslations('webPush');

  useEffect(() => {
    checkSubscription();
  }, []);

  async function checkSubscription() {
    const status = await getPushSubscriptionStatus();
    setIsSupported(status.isSupported);
    setPermission(status.permission);
    setIsSubscribed(status.isSubscribed);
    setLoading(false);
  }

  async function handleSubscribe() {
    setLoading(true);
    const success = await subscribeToPushNotifications();
    if (success) {
      setIsSubscribed(true);
      setPermission('granted');
    }
    setLoading(false);
  }

  async function handleUnsubscribe() {
    setLoading(true);
    const success = await unsubscribeFromPushNotifications();
    if (success) {
      setIsSubscribed(false);
    }
    setLoading(false);
  }

  const blocked = !isSubscribed && permission === 'denied';
  const Icon = isSubscribed || (isSupported && !blocked) ? BellRing : BellOff;
  const message = !isSupported ? t('notSupported') : isSubscribed ? t('enabledDesc') : blocked ? t('blockedMessage') : t('enableDesc');

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-option bg-sunk px-4 py-3.5">
      <Icon className="h-[22px] w-[22px] shrink-0 text-accent" aria-hidden="true" />
      <p className="min-w-[200px] flex-1 text-[15px] leading-snug">{message}</p>
      {isSupported && !blocked && (
        <Button kind="line" className="!min-h-11" onClick={isSubscribed ? handleUnsubscribe : handleSubscribe} disabled={loading}>
          {isSubscribed ? t('disableButton') : t('enableButton')}
        </Button>
      )}
    </div>
  );
}
