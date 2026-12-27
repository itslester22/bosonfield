import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { Project } from '../../types/project';
import { db } from '../../db/database';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';

interface AnimaticModalProps {
  isOpen: boolean;
  onClose: () => void;
  project: Project;
  startIndex?: number;
}

export const AnimaticModal: React.FC<AnimaticModalProps> = ({
  isOpen,
  onClose,
  project,
  startIndex = 0,
}) => {
  const scenes = project.scenes || [];
  const [index, setIndex] = useState(startIndex);
  const [playing, setPlaying] = useState(false);
  const [speakVO, setSpeakVO] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [sceneVideoUrl, setSceneVideoUrl] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (isOpen) {
      setIndex(Math.min(startIndex, Math.max(0, scenes.length - 1)));
      setElapsed(0);
      setPlaying(false);
    } else {
      setPlaying(false);
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    }
  }, [isOpen, startIndex, scenes.length]);

  const currentScene = scenes[index];
  const duration = Math.max(2, currentScene?.duration || 10);

  // Load uploaded video clip for the current scene if present (turns Animatic into rough-cut player)
  useEffect(() => {
    if (!isOpen || !currentScene?.id) {
      setSceneVideoUrl(null);
      return;
    }
    let active = true;
    let url: string | null = null;
    db.sceneVideos
      .get(currentScene.id)
      .then((rec) => {
        if (!active) return;
        if (rec?.blob) {
          url = URL.createObjectURL(rec.blob);
          setSceneVideoUrl(url);
        } else {
          setSceneVideoUrl(null);
        }
      })
      .catch(() => {
        if (active) setSceneVideoUrl(null);
      });
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [isOpen, currentScene?.id]);

  useEffect(() => {
    if (!videoRef.current || !sceneVideoUrl) return;
    if (playing) {
      videoRef.current.play().catch(() => {});
    } else {
      videoRef.current.pause();
    }
  }, [playing, sceneVideoUrl]);

  // Trigger optional browser TTS when scene changes during playback
  useEffect(() => {
    if (!isOpen || !playing || !speakVO || !currentScene?.script?.narration) return;
    if (typeof window === 'undefined' || !window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(currentScene.script.narration);
    window.speechSynthesis.speak(utter);
    return () => {
      window.speechSynthesis.cancel();
    };
  }, [isOpen, playing, speakVO, index, currentScene]);

  // Playback timer
  useEffect(() => {
    if (!isOpen || !playing || scenes.length === 0) {
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }

    timerRef.current = setInterval(() => {
      setElapsed((prev) => {
        const next = prev + 0.2;
        if (next >= duration) {
          setIndex((curr) => {
            if (curr + 1 >= scenes.length) {
              setPlaying(false);
              return 0;
            }
            return curr + 1;
          });
          return 0;
        }
        return next;
      });
    }, 200);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isOpen, playing, duration, scenes.length]);

  const ratioCss = (project.aspectRatio || '9:16').replace(':', ' / ');
  const isVertical = ['9:16', '3:4', '4:5'].includes(project.aspectRatio || '9:16');
  const pct = Math.min(100, (elapsed / duration) * 100);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Animatic Preview · ${project.name}`}
      size="lg"
    >
      {currentScene && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div
            style={{
              backgroundColor: 'var(--bg-primary)',
              border: '1px solid var(--border-subtle)',
              borderRadius: '10px',
              padding: '16px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '12px',
            }}
          >
            <div
              style={{
                width: isVertical ? 'auto' : '100%',
                height: isVertical ? 'min(48dvh, 420px)' : 'auto',
                maxWidth: isVertical ? '100%' : '640px',
                aspectRatio: ratioCss,
                borderRadius: '8px',
                overflow: 'hidden',
                backgroundColor: '#0a0a0d',
                border: '1px solid var(--border-default)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                position: 'relative',
              }}
            >
              {sceneVideoUrl ? (
                <video
                  ref={videoRef}
                  src={sceneVideoUrl}
                  controls
                  playsInline
                  muted={speakVO}
                  onEnded={() => {
                    if (playing && index + 1 < scenes.length) {
                      setElapsed(0);
                      setIndex((curr) => curr + 1);
                    } else if (playing) {
                      setPlaying(false);
                    }
                  }}
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              ) : currentScene.generatedImageUrl ? (
                <img
                  src={currentScene.generatedImageUrl}
                  alt={currentScene.title}
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              ) : (
                <div style={{ padding: '20px', textAlign: 'center', color: 'var(--text-muted)' }}>
                  <div className="font-mono" style={{ fontSize: '12px', marginBottom: '6px' }}>
                    SCENE {currentScene.sceneNumber}
                  </div>
                  <div style={{ fontSize: '13.5px', color: 'var(--text-secondary)' }}>
                    {currentScene.title}
                  </div>
                  <div style={{ fontSize: '11.5px', marginTop: '6px' }}>
                    No frame pasted yet
                  </div>
                </div>
              )}
            </div>

            {/* Clean Subtitle Bar Below Frame */}
            {currentScene.script?.narration && (
              <div
                style={{
                  width: '100%',
                  maxWidth: '640px',
                  backgroundColor: 'var(--bg-elevated)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: '8px',
                  padding: '9px 14px',
                  fontSize: '13px',
                  lineHeight: 1.45,
                  color: 'var(--text-primary)',
                  textAlign: 'center',
                }}
              >
                “{currentScene.script.narration}”
              </div>
            )}

            {/* Scene Progress */}
            <div style={{ width: '100%', maxWidth: '640px' }}>
              <div
                style={{
                  height: '4px',
                  borderRadius: '9999px',
                  backgroundColor: 'var(--bg-tertiary)',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    width: `${pct}%`,
                    height: '100%',
                    backgroundColor: 'var(--accent-primary)',
                    transition: 'width 180ms linear',
                  }}
                />
              </div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  marginTop: '6px',
                  fontSize: '12px',
                  color: 'var(--text-secondary)',
                }}
              >
                <span>
                  Scene {currentScene.sceneNumber}/{scenes.length} · <strong>{currentScene.title}</strong>
                </span>
                <span className="font-mono">
                  {elapsed.toFixed(1)}s / {duration}s
                </span>
              </div>
            </div>
          </div>

          {/* Controls */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
            <div style={{ display: 'flex', gap: '6px' }}>
              <Button
                variant="secondary"
                size="sm"
                icon={<ChevronLeft size={14} />}
                onClick={() => {
                  setElapsed(0);
                  setIndex((curr) => (curr - 1 + scenes.length) % scenes.length);
                }}
              >
                Prev
              </Button>
              <Button
                variant="primary"
                size="sm"
                icon={playing ? <Pause size={14} /> : <Play size={14} />}
                onClick={() => setPlaying((p) => !p)}
              >
                {playing ? 'Pause' : 'Play Animatic'}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                icon={<ChevronRight size={14} />}
                onClick={() => {
                  setElapsed(0);
                  setIndex((curr) => (curr + 1) % scenes.length);
                }}
              >
                Next
              </Button>
            </div>

            <Button
              variant={speakVO ? 'primary' : 'ghost'}
              size="sm"
              icon={speakVO ? <Volume2 size={14} /> : <VolumeX size={14} />}
              onClick={() => {
                if (speakVO && typeof window !== 'undefined' && window.speechSynthesis) {
                  window.speechSynthesis.cancel();
                }
                setSpeakVO((v) => !v);
              }}
              style={{ border: '1px solid var(--border-default)' }}
            >
              {speakVO ? 'Voiceover On' : 'Voiceover Off'}
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
};
