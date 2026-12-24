import React, { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner-native';
import { useAuth } from '../context/auth-context';
import { useTheme } from '../context/ThemeContext';
import { RotateCcw } from '../components/icons';
import { Button, EmptyState } from '../components/ui';

/**
 * Shown instead of the app when a signed-in account is inside its 30-day deletion grace period.
 * (Account deletion is reversible by signing in again — the web login offers the same choice.)
 */
export default function ReactivateScreen() {
  const { t } = useTranslation();
  const { reactivateAccount, logout } = useAuth();
  const { colors } = useTheme();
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
    <View style={{ flex: 1, backgroundColor: colors.ground }}>
      <EmptyState icon={RotateCcw} title={t('reactivate.title')} body={t('reactivate.body')}>
        <Button label={t('reactivate.button')} onPress={handleReactivate} busy={busy} />
        <Button kind="line" label={t('reactivate.signOut')} onPress={() => logout()} disabled={busy} />
      </EmptyState>
    </View>
  );
}
