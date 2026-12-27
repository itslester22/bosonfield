import React, { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  closeOnBackdrop?: boolean;
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  children,
  size = 'md',
  closeOnBackdrop = true,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const pointerDownOnBackdropRef = useRef(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.returnValue = '';
      dialog.close();
    }
  }, [isOpen]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = '';
      onClose();
    };

    const handleCancel = (e: Event) => {
      e.preventDefault();
      onClose();
    };

    dialog.addEventListener('close', handleClose);
    dialog.addEventListener('cancel', handleCancel);
    return () => {
      dialog.removeEventListener('close', handleClose);
      dialog.removeEventListener('cancel', handleCancel);
    };
  }, [onClose]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDialogElement>) => {
    if (!closeOnBackdrop) return;
    pointerDownOnBackdropRef.current = e.target === dialogRef.current;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDialogElement>) => {
    if (!closeOnBackdrop) return;
    // Fallback for browsers without closedby="any" (e.g., Safari)
    if (pointerDownOnBackdropRef.current && e.target === dialogRef.current) {
      onClose();
    }
    pointerDownOnBackdropRef.current = false;
  };

  const dialogAttrs: Record<string, any> = closeOnBackdrop ? { closedby: 'any' } : {};

  return (
    <dialog
      ref={dialogRef}
      className="bf-dialog"
      data-size={size}
      aria-labelledby={titleId}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      {...dialogAttrs}
    >
      {isOpen && (
        <>
          <div className="bf-dialog-header">
            <h3 id={titleId} className="bf-dialog-title">
              {title}
            </h3>
            <button
              type="button"
              className="bf-dialog-close"
              onClick={onClose}
              aria-label="Close dialog"
            >
              <X size={18} />
            </button>
          </div>
          <div className="bf-dialog-body">{children}</div>
        </>
      )}
    </dialog>
  );
};
