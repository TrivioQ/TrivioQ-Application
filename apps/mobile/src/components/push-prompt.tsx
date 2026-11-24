import React, { useEffect, useMemo, useState } from 'react';
import { Modal, View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../context/ThemeContext';
import { ThemeColors } from '../theme/colors';
import { radius } from '../theme/radius';
import { getNotificationPermissionStatus, subscribeToPushNotifications } from '../lib/push-notification-service';

const ASKED_KEY = '@trivioq/pushPromptShown';

/**
 * Explains why we want notifications BEFORE the one-shot OS permission dialog appears (iOS never
 * asks twice, so a cold "Allow notifications?" right after sign-in wastes the only chance).
 * Shown once, after onboarding, only if the OS permission is still undetermined. "Not now" is final —
 * the user can still enable notifications later from Preferences.
 */
export function PushPrompt() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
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
    <Modal visible={visible} transparent animationType="fade" onRequestClose={() => close(false)}>
      <View style={styles.backdrop}>
        <View style={styles.card} accessibilityViewIsModal>
          <Text style={styles.emoji}>🔔</Text>
          <Text accessibilityRole="header" style={styles.title}>
            {t('pushPrompt.title')}
          </Text>
          <Text style={styles.body}>{t('pushPrompt.body')}</Text>
          <TouchableOpacity accessibilityRole="button" style={styles.primary} activeOpacity={0.8} onPress={() => close(true)}>
            <Text style={styles.primaryText}>{t('pushPrompt.enable')}</Text>
          </TouchableOpacity>
          <TouchableOpacity accessibilityRole="button" style={styles.secondary} onPress={() => close(false)}>
            <Text style={styles.secondaryText}>{t('pushPrompt.notNow')}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center', padding: 24 },
    card: { alignSelf: 'stretch', backgroundColor: colors.bgPrimary, borderRadius: radius.lg, padding: 24, alignItems: 'center' },
    emoji: { fontSize: 44, marginBottom: 8 },
    title: { fontSize: 22, fontWeight: '800', color: colors.textPrimary, textAlign: 'center' },
    body: { fontSize: 14, color: colors.textSecondary, textAlign: 'center', marginTop: 10, lineHeight: 20 },
    primary: { alignSelf: 'stretch', alignItems: 'center', backgroundColor: colors.brand, borderRadius: radius.md, paddingVertical: 14, marginTop: 22 },
    primaryText: { color: colors.onAccent, fontWeight: '800', fontSize: 16 },
    secondary: { paddingVertical: 12, marginTop: 6 },
    secondaryText: { color: colors.textSecondary, fontWeight: '600', fontSize: 15 },
  });
