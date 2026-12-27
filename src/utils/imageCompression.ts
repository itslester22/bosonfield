/**
 * Client-side image compression and clipboard extraction utilities.
 * Keeps IndexedDB lean when pasting/uploading frames from Gemini, ChatGPT, or Flux.
 */

export interface CompressOptions {
  maxDimension?: number;
  quality?: number;
}

function readAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to decode image.'));
    img.src = src;
  });
}

export async function compressImageFile(
  file: Blob,
  options: CompressOptions = {}
): Promise<string> {
  const maxDimension = options.maxDimension ?? 1280;
  const quality = options.quality ?? 0.82;

  // Pass through SVG data cleanly without rasterizing
  if (file.type === 'image/svg+xml') {
    return readAsDataUrl(file);
  }

  const rawDataUrl = await readAsDataUrl(file);

  try {
    const img = await loadImage(rawDataUrl);
    let { width, height } = img;

    if (width <= 0 || height <= 0) {
      return rawDataUrl;
    }

    const scale = Math.min(1, maxDimension / Math.max(width, height));
    width = Math.max(1, Math.round(width * scale));
    height = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return rawDataUrl;

    ctx.drawImage(img, 0, 0, width, height);

    // Prefer WebP when supported; fall back to JPEG
    const webp = canvas.toDataURL('image/webp', quality);
    if (webp.startsWith('data:image/webp')) {
      return webp.length < rawDataUrl.length ? webp : rawDataUrl;
    }

    const jpeg = canvas.toDataURL('image/jpeg', quality);
    return jpeg.length < rawDataUrl.length ? jpeg : rawDataUrl;
  } catch {
    return rawDataUrl;
  }
}

export function extractImageFromClipboardEvent(
  event: ClipboardEvent | React.ClipboardEvent
): File | null {
  const items = event.clipboardData?.items;
  if (!items) return null;

  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    if (item.type && item.type.startsWith('image/')) {
      const file = item.getAsFile();
      if (file) return file;
    }
  }
  return null;
}

export function estimateDataUrlSizeKB(dataUrl: string | null | undefined): number {
  if (!dataUrl) return 0;
  const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
  return Math.round((base64.length * 3) / 4 / 1024);
}

/**
 * Converts a data URL (JPEG/WebP/PNG/SVG) to an image/png Blob and copies it
 * to the system clipboard so users can Ctrl+V straight into Gemini/ChatGPT/Flow.
 */
export async function copyImageDataUrlToClipboard(dataUrl: string): Promise<void> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.clipboard?.write ||
    typeof ClipboardItem === 'undefined'
  ) {
    throw new Error('Image clipboard copy is not supported in this browser.');
  }

  const img = await loadImage(dataUrl);
  const width = img.naturalWidth || img.width || 1024;
  const height = img.naturalHeight || img.height || 1024;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not initialize canvas for image copy.');
  ctx.drawImage(img, 0, 0, width, height);

  const pngBlob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Failed to encode PNG image for clipboard.'));
    }, 'image/png');
  });

  await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob })]);
}
