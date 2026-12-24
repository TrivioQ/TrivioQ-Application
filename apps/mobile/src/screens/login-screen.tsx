import React, { useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ForgotPasswordModal, GoogleButton, OrDivider } from '../components/auth-extras';
import { LegalLinks } from '../components/legal-links';
import { Logo } from '../components/logo';
import { Button, Field, InlineLink, Screen, Text, TextLink } from '../components/ui';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { AuthStackParamList } from '../navigation/app-navigator';
import { useAuth } from '../context/auth-context';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner-native';

export default function LoginScreen() {
  const { t } = useTranslation();
  const { loginWithEmail, signInWithGoogle } = useAuth();
  const navigation = useNavigation<NativeStackNavigationProp<AuthStackParamList>>();
  const insets = useSafeAreaInsets();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isPending, setIsPending] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);

  const handleLogin = async () => {
    if (!email || !password) {
      toast.error(t('auth.missingFields'));
      return;
    }

    setIsPending(true);
    try {
      await loginWithEmail(email, password);
      toast.success(t('auth.loginSuccess'));
    } catch (error: any) {
      console.error('Login failed:', error);
      toast.error(error.message || t('auth.loginFailed'));
    } finally {
      setIsPending(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setIsPending(true);
    try {
      await signInWithGoogle();
      toast.success(t('auth.loginSuccess'));
    } catch (error: any) {
      console.error('Google sign-in failed:', error);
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
          {t('auth.signInTitle')}
        </Text>
        <Text tone="mute">
          {t('auth.noAccount')}
          <InlineLink onPress={() => navigation.navigate('Signup')}>{t('auth.signUpLink')}</InlineLink>
        </Text>
      </View>

      <GoogleButton onPress={handleGoogleSignIn} disabled={isPending} />
      <OrDivider />

      <View style={{ gap: 16 }}>
        <Field label={t('auth.emailLabel')} autoComplete="email" textContentType="username" value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" />
        <View>
          <Field label={t('auth.passwordLabel')} autoComplete="current-password" textContentType="password" value={password} onChangeText={setPassword} secureTextEntry onSubmitEditing={handleLogin} returnKeyType="go" />
          <TextLink chevron={false} label={t('auth.forgotPassword')} onPress={() => setForgotOpen(true)} style={{ alignSelf: 'flex-end' }} />
        </View>
        <Button label={t('auth.signInButton')} onPress={handleLogin} busy={isPending} />
      </View>

      <LegalLinks />
      <ForgotPasswordModal visible={forgotOpen} initialEmail={email} onClose={() => setForgotOpen(false)} />
    </Screen>
  );
}
