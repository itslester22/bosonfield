/**
 * Client-side video frame extraction & sharpness/exposure scoring.
 * Enables picking exact frames or automatically grabbing the best non-black,
 * sharpest final frame from an uploaded scene video clip.
 */

export interface VideoMetadata {
  duration: number;
  width: number;
  height: number;
}

export interface CandidateFrame {
  time: number;
  dataUrl: string;
  score: number;
  isRecommended: boolean;
}

export interface ExtractedTailResult extends VideoMetadata {
  candidates: CandidateFrame[];
  best: CandidateFrame;
}

async function loadVideoBlob(blob: Blob): Promise<{
  video: HTMLVideoElement;
  cleanup: () => void;
}> {
  const objectUrl = URL.createObjectURL(blob);
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.src = objectUrl;

  const cleanup = () => {
    video.pause();
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(objectUrl);
  };

  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error('Timed out loading video file. Make sure it is a valid MP4 or WebM clip.'));
    }, 8000);

    const onReady = () => {
      clearTimeout(timer);
      video.removeEventListener('loadeddata', onReady);
      video.removeEventListener('error', onError);
      resolve();
    };
    const onError = () => {
      clearTimeout(timer);
      video.removeEventListener('loadeddata', onReady);
      video.removeEventListener('error', onError);
      reject(new Error('Could not decode this video format in the browser.'));
    };

    video.addEventListener('loadeddata', onReady);
    video.addEventListener('error', onError);
    video.load();
  });

  return { video, cleanup };
}

async function seekVideoTo(video: HTMLVideoElement, targetTime: number): Promise<void> {
  const maxSafe = Math.max(0, (Number.isFinite(video.duration) ? video.duration : 0) - 0.03);
  const clamped = Math.max(0, Math.min(targetTime, maxSafe));

  if (Math.abs(video.currentTime - clamped) < 0.008 && video.readyState >= 2) {
    return;
  }

  await new Promise<void>((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      video.removeEventListener('seeked', finish);
      // Wait one paint frame when available so decoded pixels are ready for drawImage
      if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(() => resolve());
      } else {
        resolve();
      }
    };

    const timer = setTimeout(finish, 2500);
    video.addEventListener('seeked', finish, { once: true });
    video.currentTime = clamped;
  });
}

function captureFrameDataUrl(
  video: HTMLVideoElement,
  maxDimension = 1280,
  quality = 0.84
): string {
  const vw = video.videoWidth || 720;
  const vh = video.videoHeight || 1280;
  const scale = Math.min(1, maxDimension / Math.max(vw, vh));
  const width = Math.max(1, Math.round(vw * scale));
  const height = Math.max(1, Math.round(vh * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable.');
  ctx.drawImage(video, 0, 0, width, height);

  const webp = canvas.toDataURL('image/webp', quality);
  if (webp.startsWith('data:image/webp')) return webp;
  return canvas.toDataURL('image/jpeg', quality);
}

/**
 * Scores a frame based on edge sharpness (Laplacian energy), usable exposure
 * (penalizing pure black/white fade frames), and a subtle recency bonus.
 */
function scoreFrameQuality(video: HTMLVideoElement, recencyWeight: number): number {
  const vw = video.videoWidth || 160;
  const vh = video.videoHeight || 160;
  const analysisW = 160;
  const analysisH = Math.max(40, Math.round((vh / vw) * analysisW));

  const canvas = document.createElement('canvas');
  canvas.width = analysisW;
  canvas.height = analysisH;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return recencyWeight;

  ctx.drawImage(video, 0, 0, analysisW, analysisH);
  const { data } = ctx.getImageData(0, 0, analysisW, analysisH);

  const pixels = analysisW * analysisH;
  const luma = new Float32Array(pixels);
  let sum = 0;
  for (let i = 0; i < pixels; i += 1) {
    const idx = i * 4;
    const y = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
    luma[i] = y;
    sum += y;
  }
  const mean = sum / pixels;

  // Brightness variance to detect flat/solid black or white frames
  let varianceSum = 0;
  for (let i = 0; i < pixels; i += 1) {
    const d = luma[i] - mean;
    varianceSum += d * d;
  }
  const stdDev = Math.sqrt(varianceSum / pixels);

  // Laplacian edge energy across interior pixels
  let lapSum = 0;
  let count = 0;
  for (let y = 1; y < analysisH - 1; y += 1) {
    const row = y * analysisW;
    for (let x = 1; x < analysisW - 1; x += 1) {
      const i = row + x;
      const lap =
        4 * luma[i] - luma[i - 1] - luma[i + 1] - luma[i - analysisW] - luma[i + analysisW];
      lapSum += Math.abs(lap);
      count += 1;
    }
  }
  const sharpness = count > 0 ? lapSum / count : 0;

  // Penalize nearly-black or blown-out white fade frames heavily
  let exposureFactor = 1.0;
  if (mean < 12 || stdDev < 6) exposureFactor = 0.1;
  else if (mean < 24 || mean > 240) exposureFactor = 0.45;

  const visualScore = (sharpness * 1.0 + stdDev * 0.25) * exposureFactor;
  // Subtle recency tie-breaker (prefers closer to the end when frames are equally sharp)
  return visualScore * (0.9 + 0.1 * recencyWeight) + recencyWeight * 0.5;
}

export async function getVideoBlobMetadata(blob: Blob): Promise<VideoMetadata> {
  const { video, cleanup } = await loadVideoBlob(blob);
  try {
    return {
      duration: Number.isFinite(video.duration) ? video.duration : 0,
      width: video.videoWidth || 0,
      height: video.videoHeight || 0,
    };
  } finally {
    cleanup();
  }
}

export async function extractTailCandidateFrames(
  blob: Blob,
  sampleCount = 6
): Promise<ExtractedTailResult> {
  const { video, cleanup } = await loadVideoBlob(blob);
  try {
    const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 1;
    const width = video.videoWidth || 0;
    const height = video.videoHeight || 0;
    const tailWindow = Math.min(1.2, Math.max(0.25, duration * 0.35));
    const endTime = Math.max(0, duration - 0.04);
    const startTime = Math.max(0, endTime - tailWindow);

    const candidates: CandidateFrame[] = [];
    let bestIdx = 0;
    let bestScore = -Infinity;

    for (let i = 0; i < sampleCount; i += 1) {
      const ratio = sampleCount > 1 ? i / (sampleCount - 1) : 1;
      const t = startTime + (endTime - startTime) * ratio;
      await seekVideoTo(video, t);
      const score = scoreFrameQuality(video, ratio);
      const dataUrl = captureFrameDataUrl(video, 1280, 0.84);
      candidates.push({
        time: Number(video.currentTime.toFixed(2)),
        dataUrl,
        score: Number(score.toFixed(2)),
        isRecommended: false,
      });
      if (score > bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }

    candidates[bestIdx].isRecommended = true;

    return {
      duration,
      width,
      height,
      candidates,
      best: candidates[bestIdx],
    };
  } finally {
    cleanup();
  }
}

export async function extractBestFinalFrame(blob: Blob): Promise<{
  dataUrl: string;
  time: number;
  duration: number;
  width: number;
  height: number;
  score: number;
}> {
  const result = await extractTailCandidateFrames(blob, 6);
  return {
    dataUrl: result.best.dataUrl,
    time: result.best.time,
    duration: result.duration,
    width: result.width,
    height: result.height,
    score: result.best.score,
  };
}

export async function captureSingleFrameAtTime(blob: Blob, time: number): Promise<string> {
  const { video, cleanup } = await loadVideoBlob(blob);
  try {
    await seekVideoTo(video, time);
    return captureFrameDataUrl(video, 1280, 0.84);
  } finally {
    cleanup();
  }
}
