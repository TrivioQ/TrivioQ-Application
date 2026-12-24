import React, { useState, useEffect } from 'react';
import { Alert, Linking, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { subscribeToPushNotifications, unsubscribeFromPushNotifications, getNotificationPermissionStatus } from '../lib/push-notification-service';
import { Bell, BellOff, CircleAlert } from './icons';
import { Button, IconTile, Notice, Text, TextLink } from './ui';

export function PushNotificationSettings() {
  const { t } = useTranslation();

  const [isSubscribed, setIsSubscribed] = useState(false);
  const [isSupported, setIsSupported] = useState(true);
  const [permissionStatus, setPermissionStatus] = useState<'granted' | 'denied' | 'undetermined'>('undetermined');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    checkSubscription();
  }, []);

  async function checkSubscription() {
    const status = await getNotificationPermissionStatus();
    setIsSupported(status.isSupported);
    setPermissionStatus(status.status);
    setIsSubscribed(status.isGranted);
    setLoading(false);
  }

  async function handleSubscribe() {
    setLoading(true);
    const success = await subscribeToPushNotifications();
    if (success) {
      setIsSubscribed(true);
      setPermissionStatus('granted');
      Alert.alert(t('notifications.pushEnabled'), t('notifications.pushEnabledSub'));
    } else {
      Alert.alert(t('notifications.pushEnableFailed'), t('notifications.pushEnableFailedSub'));
    }
    setLoading(false);
  }

  async function handleUnsubscribe() {
    setLoading(true);
    const success = await unsubscribeFromPushNotifications();
    if (success) {
      setIsSubscribed(false);
      Alert.alert(t('notifications.pushDisabled'), t('notifications.pushDisabledSub'));
    }
    setLoading(false);
  }

  if (!isSupported) {
    return (
      <Notice icon={BellOff}>
        <Text variant="small" tone="mute">
          {t('notifications.notSupported')}
        </Text>
      </Notice>
    );
  }

  const denied = permissionStatus === 'denied';

  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 13 }}>
        <IconTile icon={isSubscribed ? Bell : BellOff} tone={isSubscribed ? 'accent' : 'plain'} />
        <View style={{ flex: 1 }}>
          <Text variant="strong">{t('notifications.pushTitle')}</Text>
          <Text variant="small" tone="mute">
            {isSubscribed ? t('notifications.pushEnabledDesc') : t('notifications.pushEnableDesc')}
          </Text>
        </View>
        {!denied && <Button small kind={isSubscribed ? 'line' : 'main'} label={isSubscribed ? t('common.disable') : t('common.enable')} onPress={isSubscribed ? handleUnsubscribe : handleSubscribe} busy={loading} />}
      </View>
      {denied && (
        <Notice icon={CircleAlert} tone="hot">
          <Text variant="small" tone="hot">
            {t('notifications.permissionDenied')}
          </Text>
          <TextLink label={t('notifications.openSettings')} onPress={() => Linking.openSettings()} />
        </Notice>
      )}
    </View>
  );
}
