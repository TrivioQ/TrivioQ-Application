'use client';

import { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { useAuthSync } from '@/hooks/use-auth-sync';
import { useAuth } from '@/context/auth-provider';
import { AuthLayout, AuthLoading, GoogleButton, OrDivider } from '@/components/auth-layout';
import { ForgotPasswordDialog } from '@/components/forgot-password-dialog';
import { Button, Card, Field, H2, textLinkClass } from '@/components/ui';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, isLoading } = useAuth();
  const t = useTranslations('auth');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [keepMeLoggedIn, setKeepMeLoggedIn] = useState(false);
  const [pendingReactivationToken, setPendingReactivationToken] = useState<string | null>(null);
  const [isReactivating, setIsReactivating] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);

  // Errors are shown as toast notifications via useAuthSync → useNotification
  const { isPending, loginWithEmailSync, signInWithGoogleSync } = useAuthSync();

  useEffect(() => {
    if (!isLoading && user) {
      const callbackUrl = searchParams.get('callbackUrl');
      (async () => {
        let destination = '/dashboard';
        if (callbackUrl && callbackUrl.startsWith('/')) {
          destination = callbackUrl;
        } else {
          try {
            const profile = await import('@/lib/api').then((m) => m.makeAPICallV1<{ onboardingComplete?: boolean }>('users/me'));
            if (profile?.onboardingComplete === false) destination = '/get-started';
          } catch {
            // fall through to /dashboard
          }
        }
        router.replace(destination);
      })();
    }
  }, [user, isLoading, router, searchParams]);

  if (isLoading || user) {
    return <AuthLoading />;
  }

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await loginWithEmailSync(email, password, keepMeLoggedIn);
    } catch (err: any) {
      if (err?.code === 'ACCOUNT_PENDING_DELETION' && err?.data?.idToken) {
        setPendingReactivationToken(err.data.idToken);
      }
    }
  };

  const handleReactivate = async () => {
    if (!pendingReactivationToken) return;
    setIsReactivating(true);
    try {
      const res = await fetch('/api/auth/reactivate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: pendingReactivationToken }),
      });
      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.message || t('reactivateFailed'));
      }

      toast.success(t('reactivated'));
      window.location.href = '/dashboard';
    } catch (err: any) {
      toast.error(err.message || t('reactivateFailed'));
      setPendingReactivationToken(null);
    } finally {
      setIsReactivating(false);
    }
  };

  if (pendingReactivationToken) {
    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <Card className="flex max-w-md flex-col gap-3 !p-8">
          <H2 className="text-[26px]">{t('pendingDeletionTitle')}</H2>
          <p className="text-mute">{t('pendingDeletionBody')}</p>
          <div className="mt-3 flex flex-wrap gap-2.5">
            <Button onClick={handleReactivate} disabled={isReactivating}>
              {isReactivating ? t('reactivating') : t('reactivate')}
            </Button>
            <Button kind="line" onClick={() => setPendingReactivationToken(null)} disabled={isReactivating}>
              {t('cancel')}
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  const handleGoogleLogin = async () => {
    await signInWithGoogleSync();
  };

  return (
    <AuthLayout
      title={t('signInTitle')}
      sub={
        <>
          {t('signInSubtitle')}{' '}
          <Link href="/signup" className={textLinkClass}>
            {t('signInSubtitleLink')}
          </Link>
        </>
      }
    >
      <GoogleButton onClick={handleGoogleLogin} disabled={isPending}>
        {t('googleButton')}
      </GoogleButton>
      <OrDivider />
      <form className="flex flex-col gap-4" onSubmit={handleEmailLogin}>
        <Field id="email" label={t('emailLabel')} type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} disabled={isPending} />
        <Field id="password" label={t('passwordLabel')} type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} disabled={isPending} />
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-[15px]">
            <input type="checkbox" className="h-5 w-5" checked={keepMeLoggedIn} onChange={(e) => setKeepMeLoggedIn(e.target.checked)} disabled={isPending} />
            {t('keepMeLoggedIn')}
          </label>
          <button type="button" onClick={() => setForgotOpen(true)} className={`${textLinkClass} min-h-11 text-[15px]`}>
            {t('forgotPassword')}
          </button>
        </div>
        <Button type="submit" className="min-h-[50px] !text-base" disabled={isPending}>
          {isPending ? t('authenticating') : t('signInButton')}
        </Button>
      </form>
      <ForgotPasswordDialog open={forgotOpen} initialEmail={email} onClose={() => setForgotOpen(false)} />
    </AuthLayout>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
