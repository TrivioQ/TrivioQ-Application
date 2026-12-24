'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useAuthSync } from '@/hooks/use-auth-sync';
import { useAuth } from '@/context/auth-provider';
import { toast } from 'sonner';
import { makeAPICallV1 } from '@/lib/api';
import { AuthLayout, AuthLoading, GoogleButton, OrDivider } from '@/components/auth-layout';
import { Button, Field, textLinkClass } from '@/components/ui';

interface UserMeShape {
  onboardingComplete?: boolean;
}

export default function SignupPage() {
  const router = useRouter();
  const { user, isLoading } = useAuth();
  const t = useTranslations('auth');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [agreedToTerms, setAgreedToTerms] = useState(false);

  const searchParams = useSearchParams();
  const [referralCode, setReferralCode] = useState(searchParams.get('referral') ?? '');

  const { isPending, registerWithEmailSync, signInWithGoogleSync } = useAuthSync();

  // Users who are already signed in should be sent to the right destination depending on
  // their onboarding state — same gating logic as useAuthSync.handleSuccess.
  useEffect(() => {
    if (isLoading || !user) return;
    (async () => {
      let destination = '/dashboard';
      try {
        const profile = await makeAPICallV1<UserMeShape>('users/me');
        if (profile?.onboardingComplete === false) destination = '/get-started';
      } catch {
        // fall through to /dashboard
      }
      router.replace(destination);
    })();
  }, [user, isLoading, router]);

  if (isLoading || user) {
    return <AuthLoading />;
  }

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();

    if (dateOfBirth) {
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
        toast.error(t('ageTooYoung'));
        return;
      }
    }

    await registerWithEmailSync(email, password, username, displayName, dateOfBirth, referralCode || undefined);
  };

  const handleGoogleSignup = () => {
    signInWithGoogleSync(referralCode || undefined);
  };

  const pair = 'grid gap-4 sm:grid-cols-2';

  return (
    <AuthLayout
      title={t('createTitle')}
      sub={
        <>
          {t('createSubtitle')}{' '}
          <Link href="/login" className={textLinkClass}>
            {t('createSubtitleLink')}
          </Link>
        </>
      }
    >
      <form className="flex flex-col gap-4" onSubmit={handleSignup}>
        {/* Applies to both ways of signing up, so it comes first. */}
        <label className="flex cursor-pointer items-start gap-2.5 text-[15px] leading-normal">
          <input id="terms" type="checkbox" checked={agreedToTerms} onChange={(e) => setAgreedToTerms(e.target.checked)} disabled={isPending} className="mt-0.5 h-5 w-5 shrink-0" />
          <span>
            {t('termsAgreement')}{' '}
            <Link href="/terms" target="_blank" className={textLinkClass}>
              {t('termsLink')}
            </Link>{' '}
            {t('and')}{' '}
            <Link href="/privacy" target="_blank" className={textLinkClass}>
              {t('privacyLink')}
            </Link>
            {t('ageConfirmation')}
          </span>
        </label>
        <GoogleButton onClick={handleGoogleSignup} disabled={isPending || !agreedToTerms}>
          {t('googleSignupButton')}
        </GoogleButton>
        <OrDivider />
        <div className={pair}>
          <Field id="displayName" label={t('displayNameLabel')} required autoComplete="name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} disabled={isPending} />
          <Field id="username" label={t('usernameLabel')} required minLength={3} maxLength={30} pattern="[a-zA-Z0-9_.]+" title={t('usernameTitle')} autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value.toLowerCase())} disabled={isPending} />
        </div>
        <Field id="email" label={t('emailLabel')} type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} disabled={isPending} />
        <Field id="password" label={t('passwordLabel')} help={t('passwordMinLength')} type="password" required minLength={8} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} disabled={isPending} />
        <div className={pair}>
          <Field id="dateOfBirth" label={t('dateOfBirthLabel')} help={t('dateOfBirthHelp')} type="date" required autoComplete="bday" value={dateOfBirth} onChange={(e) => setDateOfBirth(e.target.value)} disabled={isPending} />
          <Field id="referralCode" label={t('referralCodeLabel')} value={referralCode} onChange={(e) => setReferralCode(e.target.value)} disabled={isPending} />
        </div>
        <Button type="submit" className="min-h-[50px] !text-base" disabled={isPending || !agreedToTerms}>
          {isPending ? t('creatingAccount') : t('createButton')}
        </Button>
        {!agreedToTerms && <p className="text-center text-sm text-mute">{t('termsRequired')}</p>}
      </form>
    </AuthLayout>
  );
}
