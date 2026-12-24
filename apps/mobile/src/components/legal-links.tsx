import React from 'react';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import type { AuthStackParamList } from '../navigation/app-navigator';
import { InlineLink, Text } from './ui';

/** "By continuing you agree to our Terms and Privacy Policy" — links open the public legal screens. */
export function LegalLinks() {
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<AuthStackParamList>>();

  return (
    <Text variant="caption" tone="mute" center>
      {t('auth.legalPrefix')}
      <InlineLink onPress={() => navigation.navigate('Terms')}>{t('auth.termsLink')}</InlineLink>
      {t('auth.legalAnd')}
      <InlineLink onPress={() => navigation.navigate('Privacy')}>{t('auth.privacyLink')}</InlineLink>.
    </Text>
  );
}
