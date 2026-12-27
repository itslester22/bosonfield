import React, { useRef, useState } from 'react';
import { ClipboardPaste, Eye, ImagePlus, Trash2, Upload } from 'lucide-react';
import { toast } from 'sonner';
import {
  compressImageFile,
  estimateDataUrlSizeKB,
  extractImageFromClipboardEvent,
} from '../../utils/imageCompression';
import { Button } from './Button';
import { Modal } from './Modal';

interface SceneFrameDropzoneProps {
  imageUrl: string | null;
  aspectRatio?: string;
  label?: string;
  helperText?: string;
  onImageChange: (dataUrl: string | null) => void;
}

export const SceneFrameDropzone: React.FC<SceneFrameDropzoneProps> = ({
  imageUrl,
  aspectRatio = '9:16',
  label = 'Scene Frame',
  helperText = 'Paste (Ctrl+V), drop, or upload the generated image from Gemini / ChatGPT.',
  onImageChange,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

  const processFile = async (file: File | Blob) => {
    if (!file.type.startsWith('image/')) {
      toast.error('Please use an image file (PNG, JPG, or WebP).');
      return;
    }
    setBusy(true);
    try {
      const compressed = await compressImageFile(file, { maxDimension: 1280, quality: 0.82 });
      const kb = estimateDataUrlSizeKB(compressed);
      onImageChange(compressed);
      toast.success(`Frame saved (${kb} KB).`);
    } catch {
      toast.error('Failed to process image.');
    } finally {
      setBusy(false);
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    const file = extractImageFromClipboardEvent(e);
    if (file) {
      e.preventDefault();
      processFile(file);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) processFile(file);
  };

  const handlePasteButton = async () => {
    try {
      if (navigator.clipboard && 'read' in navigator.clipboard) {
        const items = await navigator.clipboard.read();
        for (const item of items) {
          const imageType = item.types.find((t) => t.startsWith('image/'));
          if (imageType) {
            const blob = await item.getType(imageType);
            await processFile(blob);
            return;
          }
        }
        toast.info('No image found on your clipboard. Copy the image first, then click Paste.');
      } else {
        toast.info('Click this box and press Ctrl+V to paste an image.');
      }
    } catch {
      toast.info('Click inside the dropzone and press Ctrl+V to paste directly.');
    }
  };

  const ratioCss = (aspectRatio || '9:16').replace(':', ' / ');
  const isVertical = ['9:16', '3:4', '4:5'].includes(aspectRatio);
  const kb = imageUrl ? estimateDataUrlSizeKB(imageUrl) : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
        <span className="bf-label" style={{ margin: 0 }}>
          {label} {imageUrl ? `· ${kb} KB` : ''}
        </span>
        <div style={{ display: 'flex', gap: '6px' }}>
          <Button
            variant="ghost"
            size="sm"
            icon={<ClipboardPaste size={13} />}
            onClick={handlePasteButton}
            disabled={busy}
          >
            Paste
          </Button>
          <Button
            variant="ghost"
            size="sm"
            icon={<Upload size={13} />}
            onClick={() => fileInputRef.current?.click()}
            disabled={busy}
          >
            Upload
          </Button>
          {imageUrl && (
            <Button
              variant="ghost"
              size="sm"
              icon={<Trash2 size={13} />}
              onClick={() => onImageChange(null)}
              aria-label="Remove frame"
              style={{ color: 'var(--accent-danger)' }}
            />
          )}
        </div>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/svg+xml"
        style={{ display: 'none' }}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) processFile(file);
          e.target.value = '';
        }}
      />

      <div
        className={`frame-dropzone ${dragging ? 'dragging' : ''}`}
        tabIndex={0}
        onPaste={handlePaste}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        style={{
          padding: imageUrl ? '10px' : '22px 16px',
          minHeight: imageUrl ? 'auto' : '190px',
        }}
      >
        {imageUrl ? (
          <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
            <div
              style={{
                width: '100%',
                maxWidth: isVertical ? '250px' : '100%',
                aspectRatio: ratioCss,
                borderRadius: '8px',
                overflow: 'hidden',
                backgroundColor: 'var(--bg-secondary)',
                border: '1px solid var(--border-subtle)',
                cursor: 'zoom-in',
                position: 'relative',
              }}
              onClick={() => setPreviewOpen(true)}
            >
              <img
                src={imageUrl}
                alt={label}
                style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
              />
              <button
                type="button"
                aria-label="Preview full frame"
                onClick={(e) => {
                  e.stopPropagation();
                  setPreviewOpen(true);
                }}
                style={{
                  position: 'absolute',
                  right: '8px',
                  bottom: '8px',
                  border: '1px solid rgba(255,255,255,0.2)',
                  background: 'rgba(10,10,14,0.72)',
                  color: '#fff',
                  borderRadius: '6px',
                  padding: '5px 8px',
                  fontSize: '11px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  cursor: 'pointer',
                }}
              >
                <Eye size={12} /> Full
              </button>
            </div>
            <span style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
              Drop or Ctrl+V here anytime to replace this frame
            </span>
          </div>
        ) : (
          <>
            <div
              style={{
                width: '44px',
                height: '44px',
                borderRadius: '12px',
                backgroundColor: 'var(--bg-tertiary)',
                border: '1px solid var(--border-default)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--accent-primary)',
              }}
            >
              <ImagePlus size={20} />
            </div>
            <div style={{ maxWidth: '280px' }}>
              <div style={{ fontSize: '13.5px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '4px' }}>
                {busy ? 'Compressing image…' : 'Drop or Ctrl+V your generated frame'}
              </div>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)', lineHeight: 1.45 }}>
                {helperText}
              </div>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
              disabled={busy}
            >
              Choose Image File
            </Button>
          </>
        )}
      </div>

      <Modal
        isOpen={previewOpen}
        onClose={() => setPreviewOpen(false)}
        title={label}
        size="lg"
      >
        {imageUrl && (
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <img
              src={imageUrl}
              alt={label}
              style={{
                maxWidth: '100%',
                maxHeight: '72dvh',
                borderRadius: '8px',
                border: '1px solid var(--border-subtle)',
              }}
            />
          </div>
        )}
      </Modal>
    </div>
  );
};
