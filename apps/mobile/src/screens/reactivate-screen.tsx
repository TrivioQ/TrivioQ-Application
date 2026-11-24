import React, { useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner-native';
import { useAuth } from '../context/auth-context';
import { useTheme } from '../context/ThemeContext';
import { ThemeColors } from '../theme/colors';
import { radius } from '../theme/radius';

/**
 * Shown instead of the app when a signed-in account is inside its 30-day deletion grace period.
 * (Account deletion is reversible by signing in again — the web login offers the same choice.)
 */
export default function ReactivateScreen() {
  const { t } = useTranslation();
  const { reactivateAccount, logout } = useAuth();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [busy, setBusy] = useState(false);

  const handleReactivate = async () => {
    setBusy(true);
    try {
      await reactivateAccount();
      toast.success(t('reactivate.success'));
    } catch (error) {
      console.error('Reactivation failed:', error);
      toast.error(t('reactivate.failed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.emoji}>👋</Text>
      <Text accessibilityRole="header" style={styles.title}>
        {t('reactivate.title')}
      </Text>
      <Text style={styles.body}>{t('reactivate.body')}</Text>
      <TouchableOpacity accessibilityRole="button" style={styles.primary} activeOpacity={0.8} onPress={handleReactivate} disabled={busy}>
        {busy ? <ActivityIndicator color={colors.onAccent} /> : <Text style={styles.primaryText}>{t('reactivate.button')}</Text>}
      </TouchableOpacity>
      <TouchableOpacity accessibilityRole="button" style={styles.secondary} onPress={() => logout()} disabled={busy}>
        <Text style={styles.secondaryText}>{t('reactivate.signOut')}</Text>
      </TouchableOpacity>
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, backgroundColor: colors.bgPrimary },
    emoji: { fontSize: 56, marginBottom: 16 },
    title: { fontSize: 26, fontWeight: '800', color: colors.textPrimary, textAlign: 'center' },
    body: { fontSize: 15, color: colors.textSecondary, textAlign: 'center', marginTop: 12, lineHeight: 22 },
    primary: { marginTop: 28, alignSelf: 'stretch', alignItems: 'center', backgroundColor: colors.brand, borderRadius: radius.md, paddingVertical: 14 },
    primaryText: { color: colors.onAccent, fontWeight: '800', fontSize: 16 },
    secondary: { marginTop: 12, paddingVertical: 12 },
    secondaryText: { color: colors.textSecondary, fontWeight: '600', fontSize: 15 },
  });
