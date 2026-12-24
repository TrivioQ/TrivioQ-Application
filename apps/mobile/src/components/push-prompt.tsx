import React, { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTranslation } from 'react-i18next';
import { getNotificationPermissionStatus, subscribeToPushNotifications } from '../lib/push-notification-service';
import { Bell } from './icons';
import { Button, Dialog, IconTile, Text } from './ui';

const ASKED_KEY = '@trivioq/pushPromptShown';

/**
 * Explains why we want notifications BEFORE the one-shot OS permission dialog appears (iOS never
 * asks twice, so a cold "Allow notifications?" right after sign-in wastes the only chance).
 * Shown once, after onboarding, only if the OS permission is still undetermined. "Not now" is final —
 * the user can still enable notifications later from Preferences.
 */
export function PushPrompt() {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if ((await AsyncStorage.getItem(ASKED_KEY)) !== null) return;
      const { isSupported, status } = await getNotificationPermissionStatus();
      if (!cancelled && isSupported && status === 'undetermined') setVisible(true);
    })().catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const close = async (enable: boolean) => {
    setVisible(false);
    await AsyncStorage.setItem(ASKED_KEY, '1');
    if (enable) await subscribeToPushNotifications(); // this is what triggers the OS dialog
  };

  return (
    <Dialog visible={visible} onClose={() => close(false)}>
      <IconTile icon={Bell} tone="tileB" size={52} />
      <Text variant="h2" header>
        {t('pushPrompt.title')}
      </Text>
      <Text tone="mute">{t('pushPrompt.body')}</Text>
      <Button label={t('pushPrompt.enable')} onPress={() => close(true)} style={{ marginTop: 8 }} />
      <Button kind="plain" label={t('pushPrompt.notNow')} onPress={() => close(false)} />
    </Dialog>
  );
}
