import React from 'react';
import { View } from 'react-native';
import { useNetInfo } from '@react-native-community/netinfo';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../context/ThemeContext';
import { WifiOff } from './icons';
import { Text } from './ui';

/** Thin banner shown while the device is offline; cached data stays visible. */
export function OfflineBanner() {
  const { isConnected } = useNetInfo();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const { colors } = useTheme();

  // `null` means "unknown yet" — don't flash the banner on launch.
  if (isConnected !== false) return null;

  return (
    <View accessibilityRole="alert" accessibilityLiveRegion="polite" style={{ position: 'absolute', top: 0, left: 0, right: 0, paddingTop: insets.top + 4, paddingBottom: 6, paddingHorizontal: 16, backgroundColor: colors.tileC, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, zIndex: 100 }}>
      <WifiOff size={15} color={colors.tileInk} />
      <Text variant="captionStrong" tone="tileInk">
        {t('common.offline')}
      </Text>
    </View>
  );
}
