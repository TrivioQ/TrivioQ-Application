'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Modal } from './modal';
import { Button, Field, H2 } from './ui';

/** Asks for an email and triggers the Firebase password-reset email. */
export function ForgotPasswordDialog({ open, initialEmail, onClose }: { open: boolean; initialEmail: string; onClose: () => void }) {
  const t = useTranslations('auth');
  const [email, setEmail] = useState(initialEmail);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setEmail(initialEmail);
    setError('');
  }, [open, initialEmail]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    setError('');
    try {
      const res = await fetch('/api/auth/forgot-password', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message);
      toast.success(t('resetSent'));
      onClose();
    } catch (err: any) {
      // Shown inline: toasts sit underneath an open dialog.
      setError(err.message || t('resetFailed'));
    } finally {
      setSending(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} labelledBy="forgot-title">
      <form onSubmit={submit} className="flex flex-col gap-4 p-6">
        <div className="flex flex-col gap-1.5">
          <H2 id="forgot-title">{t('forgotPasswordTitle')}</H2>
          <p className="text-mute">{t('forgotPasswordBody')}</p>
        </div>
        <Field id="forgot-email" label={t('emailLabel')} type="email" required autoFocus autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        {error && (
          <p role="alert" className="text-[15px] text-bad">
            {error}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-2.5">
          <Button kind="line" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button type="submit" disabled={sending}>
            {sending ? t('sending') : t('sendResetLink')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
