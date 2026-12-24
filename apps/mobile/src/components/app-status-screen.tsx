import React from 'react';
import { Linking, Platform, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../context/ThemeContext';
import { env } from '../config/env';
import { AppStatus, checkAppVersion, setAppStatus } from '../lib/app-status';
import { CircleArrowUp, Wrench } from './icons';
import { Button, EmptyState } from './ui';

/** Blocking screen shown when this build is too old (426) or the API is in maintenance (503). */
export function AppStatusScreen({ status }: { status: Exclude<AppStatus, { kind: 'ok' }> }) {
  const { t } = useTranslation();
  const { colors } = useTheme();

  const storeUrl = (Platform.OS === 'ios' ? env.IOS_STORE_URL : env.ANDROID_STORE_URL) || env.WEB_URL;

  return (
    <View style={{ flex: 1, backgroundColor: colors.ground }}>
      {status.kind === 'update_required' ? (
        <EmptyState icon={CircleArrowUp} title={t('appStatus.updateTitle')} body={status.minVersion ? t('appStatus.updateBodyVersion', { min: status.minVersion }) : t('appStatus.updateBody')}>
          <Button label={t('appStatus.updateButton')} onPress={() => Linking.openURL(storeUrl)} />
        </EmptyState>
      ) : (
        <EmptyState icon={Wrench} tone="hot" title={t('appStatus.maintenanceTitle')} body={status.message || t('appStatus.maintenanceBody')}>
          <Button
            label={t('appStatus.retry')}
            onPress={() => {
              // Clear the banner and re-check; if the API is still down the next request flips it back.
              setAppStatus({ kind: 'ok' });
              checkAppVersion();
            }}
          />
        </EmptyState>
      )}
    </View>
  );
}
