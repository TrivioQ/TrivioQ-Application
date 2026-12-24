import React, { createContext, useContext, useRef, useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, ButtonRow, Dialog, Text } from './ui';

type ConfirmOptions = {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  isDestructive?: boolean;
};

type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<ConfirmFn | null>(null);

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [options, setOptions] = useState<ConfirmOptions>({ title: '', message: '' });
  const resolveRef = useRef<((value: boolean) => void) | null>(null);

  const confirm = useCallback((opts: ConfirmOptions): Promise<boolean> => {
    setOptions(opts);
    setOpen(true);
    return new Promise((resolve) => {
      resolveRef.current = resolve;
    });
  }, []);

  const handleClose = (confirmed: boolean) => {
    setOpen(false);
    resolveRef.current?.(confirmed);
    resolveRef.current = null;
  };

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Dialog visible={open} onClose={() => handleClose(false)}>
        <Text variant="h2" header>
          {options.title}
        </Text>
        <Text tone="mute">{options.message}</Text>
        <ButtonRow style={{ marginTop: 8 }}>
          {options.cancelLabel !== '' && <Button kind="line" label={options.cancelLabel ?? t('common.cancel')} onPress={() => handleClose(false)} />}
          <Button kind={options.isDestructive ? 'badFill' : 'main'} label={options.confirmLabel ?? t('common.confirm')} onPress={() => handleClose(true)} />
        </ButtonRow>
      </Dialog>
    </ConfirmContext.Provider>
  );
}

export function useConfirm(): ConfirmFn {
  const ctx = useContext(ConfirmContext);
  if (!ctx) throw new Error('useConfirm must be used within a ConfirmProvider');
  return ctx;
}
