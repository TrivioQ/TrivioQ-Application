import React, { useMemo } from 'react';
import { Text, StyleSheet } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../context/ThemeContext';
import { ThemeColors } from '../theme/colors';
import type { AuthStackParamList } from '../navigation/app-navigator';

/** "By continuing you agree to our Terms and Privacy Policy" — links open the public legal screens. */
export function LegalLinks() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const navigation = useNavigation<NativeStackNavigationProp<AuthStackParamList>>();

  return (
    <Text style={styles.text}>
      {t('auth.legalPrefix')}
      <Text accessibilityRole="link" style={styles.link} onPress={() => navigation.navigate('Terms')}>
        {t('auth.termsLink')}
      </Text>
      {t('auth.legalAnd')}
      <Text accessibilityRole="link" style={styles.link} onPress={() => navigation.navigate('Privacy')}>
        {t('auth.privacyLink')}
      </Text>
      .
    </Text>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    text: { fontSize: 12, color: colors.textSecondary, textAlign: 'center', marginTop: 16, lineHeight: 18 },
    link: { color: colors.brand, fontWeight: '700' },
  });
