import React, { useMemo } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Linking, Platform } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../context/ThemeContext';
import { ThemeColors } from '../theme/colors';
import { radius } from '../theme/radius';
import { env } from '../config/env';
import { AppStatus, checkAppVersion, setAppStatus } from '../lib/app-status';

/** Blocking screen shown when this build is too old (426) or the API is in maintenance (503). */
export function AppStatusScreen({ status }: { status: Exclude<AppStatus, { kind: 'ok' }> }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const storeUrl = (Platform.OS === 'ios' ? env.IOS_STORE_URL : env.ANDROID_STORE_URL) || env.WEB_URL;

  if (status.kind === 'update_required') {
    return (
      <View style={styles.container}>
        <Text style={styles.emoji}>⬆️</Text>
        <Text accessibilityRole="header" style={styles.title}>
          {t('appStatus.updateTitle')}
        </Text>
        <Text style={styles.body}>{status.minVersion ? t('appStatus.updateBodyVersion', { min: status.minVersion }) : t('appStatus.updateBody')}</Text>
        <TouchableOpacity accessibilityRole="button" style={styles.button} activeOpacity={0.8} onPress={() => Linking.openURL(storeUrl)}>
          <Text style={styles.buttonText}>{t('appStatus.updateButton')}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.emoji}>🛠️</Text>
      <Text accessibilityRole="header" style={styles.title}>
        {t('appStatus.maintenanceTitle')}
      </Text>
      <Text style={styles.body}>{status.message || t('appStatus.maintenanceBody')}</Text>
      <TouchableOpacity
        accessibilityRole="button"
        style={styles.button}
        activeOpacity={0.8}
        onPress={() => {
          // Clear the banner and re-check; if the API is still down the next request flips it back.
          setAppStatus({ kind: 'ok' });
          checkAppVersion();
        }}
      >
        <Text style={styles.buttonText}>{t('appStatus.retry')}</Text>
      </TouchableOpacity>
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, backgroundColor: colors.bgPrimary },
    emoji: { fontSize: 56, marginBottom: 16 },
    title: { fontSize: 24, fontWeight: '800', color: colors.textPrimary, textAlign: 'center' },
    body: { fontSize: 15, color: colors.textSecondary, textAlign: 'center', marginTop: 12, lineHeight: 22 },
    button: { marginTop: 28, backgroundColor: colors.brand, borderRadius: radius.md, paddingVertical: 14, paddingHorizontal: 28 },
    buttonText: { color: colors.onAccent, fontWeight: '800', fontSize: 16 },
  });
