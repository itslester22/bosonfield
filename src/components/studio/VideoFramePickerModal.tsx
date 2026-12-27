import React, { useEffect, useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import {
  CandidateFrame,
  captureSingleFrameAtTime,
  extractTailCandidateFrames,
} from '../../utils/videoFrameExtractor';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { LoadingSpinner } from '../common/LoadingSpinner';

interface VideoFramePickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  sourceSceneNumber: number;
  targetSceneNumber: number;
  videoBlob: Blob | null;
  onSelectFrame: (dataUrl: string, time: number) => Promise<void> | void;
}

function formatTimecode(sec: number): string {
  const safe = Math.max(0, Number.isFinite(sec) ? sec : 0);
  const mins = Math.floor(safe / 60);
  const rem = safe - mins * 60;
  return `${String(mins).padStart(2, '0')}:${rem.toFixed(2).padStart(5, '0')}`;
}

export const VideoFramePickerModal: React.FC<VideoFramePickerModalProps> = ({
  isOpen,
  onClose,
  sourceSceneNumber,
  targetSceneNumber,
  videoBlob,
  onSelectFrame,
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [candidates, setCandidates] = useState<CandidateFrame[]>([]);
  const [bestFrame, setBestFrame] = useState<CandidateFrame | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [applying, setApplying] = useState(false);

  useEffect(() => {
    if (!isOpen || !videoBlob) {
      setCandidates([]);
      setBestFrame(null);
      return;
    }

    const url = URL.createObjectURL(videoBlob);
    setObjectUrl(url);
    let cancelled = false;
    setAnalyzing(true);

    extractTailCandidateFrames(videoBlob, 6)
      .then((res) => {
        if (cancelled) return;
        setDuration(res.duration);
        setCandidates(res.candidates);
        setBestFrame(res.best);
        setCurrentTime(res.best.time);
        if (videoRef.current) {
          videoRef.current.currentTime = res.best.time;
        }
      })
      .catch((err) => {
        if (!cancelled) {
          toast.error(err?.message || 'Failed to inspect video frames.');
        }
      })
      .finally(() => {
        if (!cancelled) setAnalyzing(false);
      });

    return () => {
      cancelled = true;
      URL.revokeObjectURL(url);
      setObjectUrl(null);
    };
  }, [isOpen, videoBlob]);

  const jumpTo = (time: number) => {
    const clamped = Math.max(0, Math.min(time, Math.max(0, duration - 0.02)));
    setCurrentTime(clamped);
    if (videoRef.current) {
      videoRef.current.currentTime = clamped;
    }
  };

  const applyBest = async () => {
    if (!bestFrame) return;
    setApplying(true);
    try {
      await onSelectFrame(bestFrame.dataUrl, bestFrame.time);
      onClose();
    } finally {
      setApplying(false);
    }
  };

  const applyCurrentTime = async () => {
    if (!videoBlob) return;
    setApplying(true);
    try {
      // Reuse candidate frame if already extracted at this exact timestamp
      const exact = candidates.find((c) => Math.abs(c.time - currentTime) < 0.015);
      const dataUrl = exact
        ? exact.dataUrl
        : await captureSingleFrameAtTime(videoBlob, currentTime);
      await onSelectFrame(dataUrl, currentTime);
      onClose();
    } catch (err: any) {
      toast.error(err?.message || 'Could not capture frame.');
    } finally {
      setApplying(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Pick Frame from Scene ${sourceSceneNumber} → Scene ${targetSceneNumber}`}
      size="lg"
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {/* Live Video Preview + Scrubber */}
        <div
          style={{
            backgroundColor: 'var(--bg-primary)',
            border: '1px solid var(--border-subtle)',
            borderRadius: '10px',
            padding: '12px',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'center', background: '#07070a', borderRadius: '8px', overflow: 'hidden' }}>
            {objectUrl && (
              <video
                ref={videoRef}
                src={objectUrl}
                muted
                playsInline
                preload="auto"
                onLoadedMetadata={(e) => {
                  const v = e.currentTarget;
                  if (Number.isFinite(v.duration) && v.duration > 0) {
                    setDuration(v.duration);
                    if (bestFrame) v.currentTime = bestFrame.time;
                  }
                }}
                onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                style={{ maxHeight: '300px', maxWidth: '100%', display: 'block' }}
              />
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span className="font-mono" style={{ fontSize: '12px', color: 'var(--accent-primary)', minWidth: '64px' }}>
              {formatTimecode(currentTime)}
            </span>
            <input
              type="range"
              min={0}
              max={Math.max(0.1, duration)}
              step={0.03}
              value={Math.min(currentTime, Math.max(0.1, duration))}
              onChange={(e) => jumpTo(Number(e.target.value))}
              style={{ flex: 1, accentColor: 'var(--accent-primary)' }}
              aria-label="Scrub video timeline"
            />
            <span className="font-mono" style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
              {formatTimecode(duration)}
            </span>
          </div>

          <div style={{ display: 'flex', justifyContent: 'center', gap: '6px', flexWrap: 'wrap' }}>
            {[-0.5, -0.05, 0.05, 0.5].map((delta) => (
              <Button
                key={delta}
                variant="secondary"
                size="sm"
                onClick={() => jumpTo(currentTime + delta)}
                style={{ padding: '4px 10px', fontSize: '11.5px' }}
              >
                {delta > 0 ? `+${delta}s` : `${delta}s`}
              </Button>
            ))}
          </div>
        </div>

        {/* 6 Tail Candidate Thumbnails */}
        <div>
          <span className="bf-label">
            Tail Frame Candidates (auto-scored for sharpness &amp; brightness)
          </span>
          {analyzing ? (
            <div style={{ padding: '20px 0' }}>
              <LoadingSpinner size="sm" label="Analyzing final frames…" />
            </div>
          ) : (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(96px, 1fr))',
                gap: '8px',
              }}
            >
              {candidates.map((c) => {
                const selected = Math.abs(c.time - currentTime) < 0.04;
                return (
                  <button
                    key={c.time}
                    type="button"
                    onClick={() => jumpTo(c.time)}
                    style={{
                      padding: '4px',
                      borderRadius: '8px',
                      border: `1.5px solid ${
                        selected
                          ? 'var(--accent-primary)'
                          : c.isRecommended
                          ? 'var(--accent-success)'
                          : 'var(--border-subtle)'
                      }`,
                      backgroundColor: selected ? 'var(--accent-soft)' : 'var(--bg-card)',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '4px',
                      textAlign: 'center',
                    }}
                  >
                    <div style={{ position: 'relative', borderRadius: '5px', overflow: 'hidden', background: '#07070a' }}>
                      <img
                        src={c.dataUrl}
                        alt={`Frame at ${c.time}s`}
                        style={{ width: '100%', height: '82px', objectFit: 'cover', display: 'block' }}
                      />
                      {c.isRecommended && (
                        <span
                          style={{
                            position: 'absolute',
                            top: '4px',
                            left: '4px',
                            padding: '1px 5px',
                            borderRadius: '4px',
                            fontSize: '9.5px',
                            fontWeight: 700,
                            backgroundColor: 'var(--accent-success)',
                            color: '#07140d',
                          }}
                        >
                          BEST
                        </span>
                      )}
                    </div>
                    <span className="font-mono" style={{ fontSize: '10.5px', color: 'var(--text-secondary)' }}>
                      {c.time.toFixed(2)}s
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '8px',
            borderTop: '1px solid var(--border-subtle)',
            paddingTop: '12px',
          }}
        >
          <Button variant="ghost" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {bestFrame && (
              <Button
                variant="secondary"
                size="sm"
                icon={<Sparkles size={13} />}
                onClick={applyBest}
                disabled={applying || analyzing}
              >
                Auto Best Frame ({bestFrame.time.toFixed(2)}s)
              </Button>
            )}
            <Button
              variant="primary"
              size="sm"
              onClick={applyCurrentTime}
              disabled={applying || analyzing || !videoBlob}
            >
              Use Frame at {currentTime.toFixed(2)}s for Scene {targetSceneNumber}
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
};
