import React, { useState } from 'react';
import { toast } from 'sonner-native';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/auth-context';
import { useConfirm } from '../components/confirm-modal';
import { Button, Card, Field, Screen, Text } from '../components/ui';

const firebaseMessage = (err: any, fallback: string, t: (k: string) => string) => {
  const code: string | undefined = err?.code;
  if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') return t('account.wrongPassword');
  if (code === 'auth/weak-password') return t('account.weakPassword');
  if (code === 'auth/too-many-requests') return t('account.tooManyRequests');
  return err?.response?.data?.error || fallback;
};

export default function AccountScreen() {
  const { t } = useTranslation();
  const { user, isEmailUser, changePassword, deleteAccount } = useAuth();
  const confirm = useConfirm();

  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirmNext, setConfirmNext] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleChangePassword = async () => {
    if (next.length < 8) return toast.error(t('account.weakPassword'));
    if (next !== confirmNext) return toast.error(t('account.mismatch'));
    setSaving(true);
    try {
      await changePassword(current, next);
      toast.success(t('account.passwordUpdated'));
      setCurrent('');
      setNext('');
      setConfirmNext('');
    } catch (err) {
      toast.error(firebaseMessage(err, t('account.passwordFailed'), t));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    const ok = await confirm({ title: t('account.deleteTitle'), message: t('account.deleteBody'), confirmLabel: t('account.deleteConfirm'), isDestructive: true });
    if (!ok) return;
    setDeleting(true);
    try {
      await deleteAccount();
      toast.success(t('account.deleted'));
    } catch (err) {
      toast.error(firebaseMessage(err, t('account.deleteFailed'), t));
      setDeleting(false);
    }
  };

  return (
    <Screen form>
      <Card>
        <Text variant="h3" header>
          {t('account.changePassword')}
        </Text>
        {isEmailUser ? (
          <>
            <Field label={t('account.currentPassword')} secureTextEntry value={current} onChangeText={setCurrent} autoComplete="current-password" />
            <Field label={t('account.newPassword')} help={t('account.passwordHelp')} secureTextEntry value={next} onChangeText={setNext} autoComplete="new-password" />
            <Field label={t('account.confirmPassword')} secureTextEntry value={confirmNext} onChangeText={setConfirmNext} autoComplete="new-password" />
            <Button label={t('account.updatePassword')} onPress={handleChangePassword} busy={saving} disabled={!current || !next} style={{ marginTop: 4 }} />
          </>
        ) : (
          <Text tone="mute">{t('account.socialSignIn')}</Text>
        )}
        {user?.email ? (
          <Text variant="small" tone="mute">
            {t('account.signedInAs', { email: user.email })}
          </Text>
        ) : null}
      </Card>

      <Card>
        <Text variant="h3" header>
          {t('account.dangerZone')}
        </Text>
        <Text tone="mute">{t('account.deleteHelp')}</Text>
        <Button kind="bad" label={t('account.deleteAccount')} onPress={handleDelete} busy={deleting} />
      </Card>
    </Screen>
  );
}
