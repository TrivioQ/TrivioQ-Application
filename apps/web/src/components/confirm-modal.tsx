'use client';

import { createContext, useContext, useRef, useState, useCallback } from 'react';
import { useTranslations } from 'next-intl';
import { Modal } from './modal';
import { Button, H2 } from './ui';

type ConfirmOptions = {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  isDestructive?: boolean;
};

type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<ConfirmFn | null>(null);

export function ConfirmProvider({ children }: { children: any }) {
  const commonT = useTranslations('common');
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
      <Modal open={open} onClose={() => handleClose(false)} labelledBy="confirm-title">
        <div className="flex flex-col gap-3 p-6">
          <H2 id="confirm-title">{options.title}</H2>
          <p className="text-mute">{options.message}</p>
          <div className="mt-3 flex flex-wrap justify-end gap-2.5">
            <Button kind="line" onClick={() => handleClose(false)}>
              {options.cancelLabel ?? commonT('cancel')}
            </Button>
            <Button kind={options.isDestructive ? 'bad' : 'main'} onClick={() => handleClose(true)}>
              {options.confirmLabel ?? commonT('confirm')}
            </Button>
          </div>
        </div>
      </Modal>
    </ConfirmContext.Provider>
  );
}

export function useConfirm(): ConfirmFn {
  const ctx = useContext(ConfirmContext);
  if (!ctx) throw new Error('useConfirm must be used within a ConfirmProvider');
  return ctx;
}
