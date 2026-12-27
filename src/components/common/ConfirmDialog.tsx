import React, { useEffect, useId, useRef } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { Button } from './Button';

interface ConfirmDialogProps {
  isOpen: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'primary';
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  isOpen,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger',
  onConfirm,
  onCancel,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelBtnRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const descId = useId();
  const pointerDownOnBackdropRef = useRef(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen) {
      if (!dialog.open) {
        dialog.showModal();
        // Focus Cancel by default on destructive dialogs
        setTimeout(() => cancelBtnRef.current?.focus(), 0);
      }
    } else if (dialog.open) {
      dialog.returnValue = '';
      dialog.close();
    }
  }, [isOpen]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const handleCancel = (e: Event) => {
      e.preventDefault();
      onCancel();
    };
    const handleClose = () => {
      dialog.returnValue = '';
      onCancel();
    };
    dialog.addEventListener('cancel', handleCancel);
    dialog.addEventListener('close', handleClose);
    return () => {
      dialog.removeEventListener('cancel', handleCancel);
      dialog.removeEventListener('close', handleClose);
    };
  }, [onCancel]);

  const dialogAttrs: Record<string, any> = { closedby: 'any' };

  return (
    <dialog
      ref={dialogRef}
      className="bf-dialog"
      data-size="sm"
      aria-labelledby={titleId}
      aria-describedby={descId}
      onPointerDown={(e) => {
        pointerDownOnBackdropRef.current = e.target === dialogRef.current;
      }}
      onPointerUp={(e) => {
        if (pointerDownOnBackdropRef.current && e.target === dialogRef.current) {
          onCancel();
        }
        pointerDownOnBackdropRef.current = false;
      }}
      {...dialogAttrs}
    >
      {isOpen && (
        <>
          <div className="bf-dialog-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              {variant === 'danger' && (
                <AlertTriangle size={18} style={{ color: 'var(--accent-danger)', flexShrink: 0 }} />
              )}
              <h3 id={titleId} className="bf-dialog-title">
                {title}
              </h3>
            </div>
            <button
              type="button"
              className="bf-dialog-close"
              onClick={onCancel}
              aria-label="Cancel"
            >
              <X size={16} />
            </button>
          </div>
          <div className="bf-dialog-body">
            <p
              id={descId}
              style={{
                margin: '0 0 20px',
                fontSize: '13.5px',
                lineHeight: 1.55,
                color: 'var(--text-secondary)',
              }}
            >
              {message}
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button
                ref={cancelBtnRef}
                type="button"
                className="bf-btn bf-btn-secondary bf-btn-sm"
                autoFocus
                onClick={onCancel}
              >
                {cancelLabel}
              </button>
              <Button
                variant={variant === 'danger' ? 'danger' : 'primary'}
                size="sm"
                onClick={onConfirm}
              >
                {confirmLabel}
              </Button>
            </div>
          </div>
        </>
      )}
    </dialog>
  );
};
