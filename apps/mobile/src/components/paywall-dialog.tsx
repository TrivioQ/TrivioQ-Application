import React, { useRef } from 'react';
import { Platform } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Zap } from './icons';
import { Button, Dialog, IconTile, Text } from './ui';

/** Shown when the API refuses an on-demand drop on the Free plan. Points at the plan screen, which has no purchase path in this release. */
export function PaywallDialog({ visible, onClose, onSeePlan }: { visible: boolean; onClose: () => void; onSeePlan: () => void }) {
  const { t } = useTranslation();
  const leaving = useRef(false);

  // iOS ignores a request to close the drop modal while this dialog is still closing, so wait for it.
  const seePlan = () => {
    leaving.current = Platform.OS === 'ios';
    onClose();
    if (!leaving.current) onSeePlan();
  };
  const handleDismiss = () => {
    if (!leaving.current) return;
    leaving.current = false;
    onSeePlan();
  };

  return (
    <Dialog visible={visible} onClose={onClose} onDismiss={handleDismiss} animationType="slide">
      <IconTile icon={Zap} tone="tileB" size={52} />
      <Text variant="h2" header>
        {t('paywall.title')}
      </Text>
      <Text tone="mute">{t('paywall.body')}</Text>
      <Button label={t('paywall.cta')} onPress={seePlan} style={{ marginTop: 8 }} />
      <Button kind="plain" label={t('paywall.dismiss')} onPress={onClose} />
    </Dialog>
  );
}
