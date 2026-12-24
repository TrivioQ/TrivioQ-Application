import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/auth-context';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner-native';
import { GoogleButton, OrDivider } from '../components/auth-extras';
import { LegalLinks } from '../components/legal-links';
import { Logo } from '../components/logo';
import { Button, Field, InlineLink, Screen, Text } from '../components/ui';
import { getPendingReferral } from '../lib/referral';

export default function SignupScreen({ onNavigateToLogin }: { onNavigateToLogin: () => void }) {
  const { t } = useTranslation();
  const { registerWithEmail, signInWithGoogle } = useAuth();
  const insets = useSafeAreaInsets();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [referralCode, setReferralCode] = useState('');
  const [isPending, setIsPending] = useState(false);

  // An invite link opened earlier (trivioq://signup?referral=CODE) leaves its code in storage.
  useEffect(() => {
    getPendingReferral().then((code) => code && setReferralCode((current) => current || code));
  }, []);

  const handleSignup = async () => {
    if (!email || !password || !username || !dateOfBirth) {
      toast.error(t('auth.signupMissingFields'));
      return;
    }

    // Validate date format YYYY-MM-DD
    const dobRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dobRegex.test(dateOfBirth)) {
      toast.error(t('auth.invalidDateFormat'));
      return;
    }

    const dobParts = dateOfBirth.split('-');
    const dobYear = parseInt(dobParts[0], 10);
    const dobMonth = parseInt(dobParts[1], 10);
    const dobDay = parseInt(dobParts[2], 10);

    const today = new Date();
    const currentYear = today.getFullYear();
    const currentMonth = today.getMonth() + 1;
    const currentDay = today.getDate();

    let age = currentYear - dobYear;
    if (currentMonth < dobMonth || (currentMonth === dobMonth && currentDay < dobDay)) {
      age--;
    }

    if (age < 13) {
      toast.error(t('auth.ageTooYoung'));
      return;
    }

    setIsPending(true);
    try {
      const result = await registerWithEmail(email, password, username, displayName || username, dateOfBirth, referralCode.trim() || undefined);
      toast.success(t('auth.signupSuccess'));
      // The API never blocks sign-up on a bad code, so tell the user whether it counted.
      if (referralCode.trim()) toast[result.referralApplied === false ? 'warning' : 'success'](t(result.referralApplied === false ? 'auth.referralInvalid' : 'auth.referralApplied'));
    } catch (error: any) {
      console.error('Signup failed:', error);
      toast.error(error.message || t('auth.signupFailed'));
    } finally {
      setIsPending(false);
    }
  };

  const handleGoogle = async () => {
    setIsPending(true);
    try {
      await signInWithGoogle();
      toast.success(t('auth.signupSuccess'));
    } catch (error: any) {
      console.error('Google sign-up failed:', error);
      toast.error(error.message || t('auth.googleFailed'));
    } finally {
      setIsPending(false);
    }
  };

  return (
    <Screen form contentContainerStyle={{ paddingTop: insets.top + 32, paddingBottom: insets.bottom + 24, maxWidth: 480, gap: 24 }}>
      <Logo />
      <View style={{ gap: 4 }}>
        <Text variant="h1" header>
          {t('auth.signupTitle')}
        </Text>
        <Text tone="mute">
          {t('auth.hasAccount')} <InlineLink onPress={onNavigateToLogin}>{t('auth.signInLink')}</InlineLink>
        </Text>
      </View>

      <GoogleButton onPress={handleGoogle} disabled={isPending} />
      <OrDivider />

      <View style={{ gap: 16 }}>
        <Field label={t('auth.displayNameLabel')} autoComplete="name" value={displayName} onChangeText={setDisplayName} />
        <Field label={t('auth.usernameLabel')} help={t('auth.usernamePlaceholder')} value={username} onChangeText={(v) => setUsername(v.toLowerCase())} autoCapitalize="none" autoCorrect={false} autoComplete="username-new" />
        <Field label={t('auth.emailLabel')} value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="email" />
        <Field label={t('auth.passwordLabel')} help={t('auth.passwordHelp')} value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" />
        <Field label={t('auth.dateOfBirthLabel')} help={t('auth.dateOfBirthHint')} placeholder={t('auth.dateOfBirthPlaceholder')} value={dateOfBirth} onChangeText={setDateOfBirth} keyboardType="numbers-and-punctuation" maxLength={10} />
        <Field label={t('auth.referralCodeLabel')} value={referralCode} onChangeText={setReferralCode} autoCapitalize="none" autoCorrect={false} />
        <Button label={t('auth.createButton')} onPress={handleSignup} busy={isPending} />
      </View>

      <LegalLinks />
    </Screen>
  );
}
