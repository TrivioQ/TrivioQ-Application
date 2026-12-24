'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { cx } from './ui';

/** Native <dialog>: the browser handles the focus trap, Escape and returning focus. */
export function Modal({ open, onClose, labelledBy, className, children }: { open: boolean; onClose: () => void; labelledBy: string; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={labelledBy}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      // The dialog has no padding of its own, so a click that lands on it is a backdrop click.
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className={cx('w-[calc(100%-32px)] max-w-md rounded-card border border-line bg-surface p-0 text-ink backdrop:bg-black/60', className)}
    >
      {open && children}
    </dialog>
  );
}
