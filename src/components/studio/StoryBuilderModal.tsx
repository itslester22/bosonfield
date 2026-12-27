import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Copy,
  ExternalLink,
  Layers,
  Loader2,
  Sparkles,
  Square,
  UserCheck,
  Wand2,
} from 'lucide-react';
import { toast } from 'sonner';
import { db } from '../../db/database';
import { aiClient } from '../../api/client';
import { Idea, Project } from '../../types/project';
import { Character } from '../../types/character';
import { Scene } from '../../types/scene';
import { STYLE_PRESETS } from '../../data/stylePresets';
import { MOODS } from '../../data/moods';
import { NEGATIVE_PROMPT_MODULES } from '../../data/negativePrompts';
import {
  buildBeatSequence,
  createBlankSceneForProject,
} from '../../store/useProjectStore';
import {
  computeImageInputSignature,
  formatCamera,
  formatCharacterSnippets,
  formatLighting,
  resolveSceneCharacters,
} from '../../utils/promptAssembler';
import { Button } from '../common/Button';
import { Modal } from '../common/Modal';

export type StoryBuilderPhase = 'setup' | 'building' | 'deck';

interface StoryBuilderModalProps {
  isOpen: boolean;
  initialPhase?: 'setup' | 'deck';
  project: Project;
  allCharacters: Character[];
  onClose: () => void;
  onUpdateProject: (
    id: string,
    updates: Partial<Project>,
    options?: { immediate?: boolean }
  ) => Promise<void>;
  onUpdateScene: (
    projectId: string,
    sceneId: string,
    updates: Partial<Scene>,
    options?: { immediate?: boolean }
  ) => Promise<void>;
  onOpenScene: (sceneIndex: number, step: 1 | 2 | 3 | 4) => void;
}

const SCENE_COUNT_PRESETS = [3, 4, 6, 8, 10, 12];
const DURATION_PRESETS = [5, 8, 10, 12];

interface BuildProgress {
  stage: 'outline' | 'images' | 'scripts';
  label: string;
  done: number;
  total: number;
  percent: number;
  error?: string | null;
}

export const StoryBuilderModal: React.FC<StoryBuilderModalProps> = ({
  isOpen,
  initialPhase = 'setup',
  project,
  allCharacters,
  onClose,
  onUpdateProject,
  onUpdateScene,
  onOpenScene,
}) => {
  const [phase, setPhase] = useState<StoryBuilderPhase>(initialPhase);

  // Setup state
  const [storyPrompt, setStoryPrompt] = useState('');
  const [sceneCount, setSceneCount] = useState<number>(6);
  const [sceneDuration, setSceneDuration] = useState<number>(10);
  const [styleId, setStyleId] = useState<string>(STYLE_PRESETS[0]?.id || 'cinematic');
  const [selectedCharIds, setSelectedCharIds] = useState<string[]>([]);
  const [autoImages, setAutoImages] = useState<boolean>(true);
  const [autoScripts, setAutoScripts] = useState<boolean>(false);

  // Build state
  const [progress, setProgress] = useState<BuildProgress | null>(null);
  const [isBuilding, setIsBuilding] = useState(false);
  const [builtScenes, setBuiltScenes] = useState<Scene[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const cancelRef = useRef(false);
  const abortControllerRef = useRef<AbortController | null>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      setStoryPrompt(project.description || project.idea?.concept || '');
      const currentCount = project.scenes.length || 6;
      setSceneCount(Math.min(12, Math.max(2, currentCount)));
      setSceneDuration(project.scenes[0]?.duration || 10);
      setStyleId(project.promptSettings?.styleId || STYLE_PRESETS[0]?.id || 'cinematic');
      setSelectedCharIds([...(project.characterIds || [])]);
      setBuiltScenes(project.scenes);
      setProgress(null);
      setIsBuilding(false);
      setCopiedId(null);
      setPhase(initialPhase);
    }
    wasOpenRef.current = isOpen;
  }, [isOpen, initialPhase, project]);

  useEffect(() => {
    return () => {
      cancelRef.current = true;
      abortControllerRef.current?.abort();
    };
  }, []);

  const hasAnyPrompts = useMemo(
    () => project.scenes.some((s) => Boolean(s.imagePrompt?.assembledPrompt?.trim())),
    [project.scenes]
  );

  const safeSceneCount = Math.min(12, Math.max(2, Math.round(sceneCount || 6)));
  const totalRuntime = safeSceneCount * sceneDuration;
  const shrinkingCount = Math.max(0, project.scenes.length - safeSceneCount);
  const trimmedScenes = shrinkingCount > 0 ? project.scenes.slice(safeSceneCount) : [];
  const trimmedHaveFrames = trimmedScenes.filter((s) => Boolean(s.generatedImageUrl)).length;

  const selectedChars = useMemo(
    () => allCharacters.filter((c) => selectedCharIds.includes(c.id)),
    [allCharacters, selectedCharIds]
  );

  const toggleChar = (id: string) => {
    setSelectedCharIds((prev) =>
      prev.includes(id) ? prev.filter((cid) => cid !== id) : [...prev, id]
    );
  };

  const handleClose = () => {
    if (isBuilding) {
      cancelRef.current = true;
      abortControllerRef.current?.abort();
    }
    onClose();
  };

  const handleCancelBuild = () => {
    cancelRef.current = true;
    abortControllerRef.current?.abort();
  };

  const handleBuild = async () => {
    const cleanPrompt = storyPrompt.trim();
    if (!cleanPrompt) {
      toast.error('Enter a short story prompt first.');
      return;
    }

    const promptSettings = project.promptSettings || {};
    const moodId = promptSettings.moodId || MOODS[1]?.id || 'mysterious';
    const selectedModifiers = promptSettings.selectedModifiers || [];
    const activeNegModules = promptSettings.activeNegModules || ['anatomy', 'unwanted_elements'];
    const stylePreset = STYLE_PRESETS.find((s) => s.id === styleId);
    const moodPreset = MOODS.find((m) => m.id === moodId);
    const negativePromptStr = activeNegModules
      .flatMap((key) => (NEGATIVE_PROMPT_MODULES as Record<string, string[]>)[key] || [])
      .join(', ');
    const aspectRatio = project.aspectRatio || '9:16';

    const totalSteps = 1 + (autoImages ? safeSceneCount : 0) + (autoScripts ? safeSceneCount : 0);
    let completedSteps = 0;

    cancelRef.current = false;
    setIsBuilding(true);
    setPhase('building');
    setProgress({
      stage: 'outline',
      label: `Outlining ${safeSceneCount} scenes…`,
      done: 0,
      total: safeSceneCount,
      percent: 5,
      error: null,
    });

    const controller = new AbortController();
    abortControllerRef.current = controller;

    let workingScenes: Scene[] = [];

    try {
      // ── Stage 1: Outline N scenes ──
      const charSnippet = formatCharacterSnippets(selectedChars);
      const charImgs = selectedChars.flatMap((c) => c.referenceImages || []).slice(0, 3);
      const beatSequence = buildBeatSequence(safeSceneCount);

      const idea: Idea = {
        title: project.name,
        concept: cleanPrompt,
        hookLine: cleanPrompt.slice(0, 140),
        hookScore: 8,
        targetEmotion: project.theme || 'cinematic',
        scenes_preview: beatSequence.map((b, i) => `Scene ${i + 1}: ${b.replace(/_/g, ' ')}`),
      };

      const generated = await aiClient.generateStoryboard(idea, charSnippet, charImgs, {
        sceneCount: safeSceneCount,
        sceneDuration,
        visualStyle: stylePreset?.label || styleId,
        aspectRatio,
        customPrompt: cleanPrompt,
        signal: controller.signal,
      });

      if (cancelRef.current) {
        toast.info('Story build cancelled.');
        setIsBuilding(false);
        setPhase('setup');
        return;
      }

      // Build exact N scenes while preserving overlapping IDs, pasted frames, and scene overrides
      const prevScenes = project.scenes;
      const merged: Scene[] = Array.from({ length: safeSceneCount }, (_, idx) => {
        const sceneNum = idx + 1;
        const incoming =
          generated.find((g) => Number(g.sceneNumber) === sceneNum) || generated[idx] || {};
        const fallbackBeat = beatSequence[idx] || 'rising_action';
        const existing = prevScenes[idx];

        const base = existing
          ? {
              ...existing,
              // Keep existing explicit scene cast only if still valid; otherwise inherit new project cast
              characterIds: Array.isArray(existing.characterIds)
                ? existing.characterIds.filter((cid) => selectedCharIds.includes(cid))
                : undefined,
            }
          : createBlankSceneForProject(project.id, sceneNum, fallbackBeat, sceneDuration);

        // If user added/kept cast and existing had empty explicit override, clear override so new cast applies
        const normalizedCharIds =
          Array.isArray(base.characterIds) && base.characterIds.length === 0 && selectedCharIds.length > 0
            ? undefined
            : base.characterIds;

        return {
          ...base,
          sceneNumber: sceneNum,
          title: incoming.title?.trim() || base.title || `Scene ${sceneNum}`,
          storyBeat: incoming.storyBeat || fallbackBeat,
          duration: sceneDuration,
          description: incoming.description?.trim() || cleanPrompt.slice(0, 140),
          setting: incoming.setting?.trim() || base.setting,
          action: incoming.action?.trim() || base.action,
          mood: incoming.mood?.trim() || base.mood,
          characterIds: normalizedCharIds,
          camera: {
            ...base.camera,
            ...(incoming.camera || {}),
            lens: base.camera.lens,
            sensor: base.camera.sensor,
          },
          lighting: {
            ...base.lighting,
            ...(incoming.lighting || {}),
            keyLight: base.lighting.keyLight,
            fillLight: base.lighting.fillLight,
            atmosphere: base.lighting.atmosphere,
            colorGrade: base.lighting.colorGrade,
          },
        };
      });

      // Remove uploaded video blobs for trimmed trailing scenes
      if (prevScenes.length > safeSceneCount) {
        const deletedIds = prevScenes.slice(safeSceneCount).map((s) => s.id);
        await Promise.all(deletedIds.map((id) => db.sceneVideos.delete(id).catch(() => {})));
      }

      workingScenes = merged;
      setBuiltScenes([...workingScenes]);

      await onUpdateProject(
        project.id,
        {
          description: cleanPrompt,
          idea: {
            ...idea,
            scenes_preview: merged.map((s) => s.title),
          },
          characterIds: selectedCharIds,
          promptSettings: {
            ...promptSettings,
            styleId,
          },
          scenes: merged,
        },
        { immediate: true }
      );

      completedSteps += 1;

      // ── Stage 2: Optional copy-ready Image Prompts ──
      if (autoImages && !cancelRef.current) {
        let prevPromptText: string | undefined;
        for (let i = 0; i < workingScenes.length; i++) {
          if (cancelRef.current) break;
          const target = workingScenes[i];
          setProgress({
            stage: 'images',
            label: `Writing Image Prompt ${i + 1} of ${workingScenes.length} (${target.title})…`,
            done: i,
            total: workingScenes.length,
            percent: Math.round((completedSteps / totalSteps) * 100),
          });

          const matchedChars = resolveSceneCharacters(target, selectedChars);
          const sceneCharSnippet = formatCharacterSnippets(matchedChars);
          const sceneCharImgs = matchedChars.flatMap((c) => c.referenceImages || []).slice(0, 3);
          const charIds = matchedChars.map((c) => c.id);

          const res = await aiClient.generateImagePrompt({
            sceneNumber: target.sceneNumber,
            sceneBeat: String(target.storyBeat),
            sceneDescription: target.description || target.title,
            setting: target.setting,
            action: target.action,
            mood: moodPreset?.keywords || target.mood,
            cameraConfig: formatCamera(target.camera),
            lightingConfig: formatLighting(target.lighting),
            stylePreset: stylePreset?.promptText || stylePreset?.label || '',
            characterSnippet: sceneCharSnippet,
            characterImages: sceneCharImgs,
            customModifiers: selectedModifiers,
            negativePrompt: negativePromptStr,
            aspectRatio,
            previousScenePrompt: prevPromptText,
          });

          if (cancelRef.current) break;

          const inputSignature = computeImageInputSignature({
            scene: target,
            charIds,
            styleId,
            moodId,
            modifiers: selectedModifiers,
            aspectRatio,
          });

          const nextImagePrompt = {
            ...res,
            id: target.imagePrompt?.id || `imgp_${Date.now()}_${target.sceneNumber}`,
            sceneId: target.id,
            usedCharacterIds: charIds,
            inputSignature,
            createdAt: new Date(),
          };

          const updatedScene: Scene = { ...target, imagePrompt: nextImagePrompt };
          workingScenes[i] = updatedScene;
          setBuiltScenes([...workingScenes]);
          await onUpdateScene(project.id, target.id, { imagePrompt: nextImagePrompt }, { immediate: true });

          prevPromptText = res.assembledPrompt;
          completedSteps += 1;
          setProgress({
            stage: 'images',
            label: `Saved Image Prompt ${i + 1} of ${workingScenes.length}`,
            done: i + 1,
            total: workingScenes.length,
            percent: Math.round((completedSteps / totalSteps) * 100),
          });
        }
      }

      // ── Stage 3: Optional Voiceover Scripts ──
      if (autoScripts && !cancelRef.current) {
        let prevNarration: string | undefined;
        for (let i = 0; i < workingScenes.length; i++) {
          if (cancelRef.current) break;
          const target = workingScenes[i];
          setProgress({
            stage: 'scripts',
            label: `Writing Voiceover Script ${i + 1} of ${workingScenes.length} (${target.title})…`,
            done: i,
            total: workingScenes.length,
            percent: Math.round((completedSteps / totalSteps) * 100),
          });

          const matchedChars = resolveSceneCharacters(target, selectedChars);
          const sceneCharSnippet = formatCharacterSnippets(matchedChars);
          const sceneCharImgs = matchedChars.flatMap((c) => c.referenceImages || []).slice(0, 3);

          const res = await aiClient.generateScript({
            sceneNumber: target.sceneNumber,
            sceneDescription: target.description || target.title,
            action: target.action,
            narrationStyle: target.script?.narrationStyle || 'dramatic',
            characterSnippet: sceneCharSnippet,
            characterImages: sceneCharImgs,
            setting: target.setting,
            mood: target.mood,
            duration: target.duration || sceneDuration,
            previousNarration: prevNarration,
          });

          if (cancelRef.current) break;

          const nextScript = {
            ...res,
            id: target.script?.id || `scrp_${Date.now()}_${target.sceneNumber}`,
            sceneId: target.id,
            createdAt: new Date(),
          };

          const updatedScene: Scene = { ...target, script: nextScript };
          workingScenes[i] = updatedScene;
          setBuiltScenes([...workingScenes]);
          await onUpdateScene(project.id, target.id, { script: nextScript }, { immediate: true });

          prevNarration = res.narration;
          completedSteps += 1;
          setProgress({
            stage: 'scripts',
            label: `Saved Voiceover Script ${i + 1} of ${workingScenes.length}`,
            done: i + 1,
            total: workingScenes.length,
            percent: Math.round((completedSteps / totalSteps) * 100),
          });
        }
      }

      setIsBuilding(false);
      setProgress(null);

      if (cancelRef.current) {
        toast.info('Stopped — completed scenes & prompts were saved.');
      } else {
        toast.success(
          `Built ${workingScenes.length} scenes${autoImages ? ' with copy-ready prompts' : ''}!`
        );
      }
      setPhase('deck');
    } catch (err: any) {
      if (err?.name === 'AbortError' || cancelRef.current) {
        setIsBuilding(false);
        setProgress(null);
        if (workingScenes.length > 0) {
          toast.info('Stopped — completed scenes & prompts were saved.');
          setPhase('deck');
        } else {
          toast.info('Story build cancelled.');
          setPhase('setup');
        }
        return;
      }

      setIsBuilding(false);
      const message = err?.message || 'Story build failed.';
      setProgress((prev) =>
        prev
          ? { ...prev, error: message }
          : { stage: 'outline', label: 'Build paused', done: 0, total: safeSceneCount, percent: 0, error: message }
      );
      if (workingScenes.length > 0) {
        toast.error(`Saved partial progress, then failed: ${message}`);
      } else {
        toast.error(message);
      }
    }
  };

  const deckScenes = builtScenes.length > 0 ? builtScenes : project.scenes;

  const copyPrompt = async (scene: Scene, openGemini = false) => {
    const text = scene.imagePrompt?.assembledPrompt?.trim() || '';
    if (!text) {
      toast.error(`Scene ${scene.sceneNumber} does not have an image prompt yet.`);
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(scene.id);
      setTimeout(() => setCopiedId((curr) => (curr === scene.id ? null : curr)), 1800);
      if (openGemini) {
        toast.success(`Copied Scene ${scene.sceneNumber} prompt — opening Gemini. Paste with Ctrl+V.`);
        window.open('https://gemini.google.com/app', '_blank', 'noopener,noreferrer');
      } else {
        toast.success(`Copied Scene ${scene.sceneNumber} prompt.`);
      }
    } catch {
      toast.error('Could not copy to clipboard.');
    }
  };

  const copyAllPrompts = async () => {
    const blocks = deckScenes
      .filter((s) => s.imagePrompt?.assembledPrompt?.trim())
      .map(
        (s) =>
          `=== Scene ${s.sceneNumber}: ${s.title} (${String(s.storyBeat).replace(/_/g, ' ')}) ===\n${s.imagePrompt!.assembledPrompt.trim()}`
      );
    if (blocks.length === 0) {
      toast.error('No image prompts generated yet.');
      return;
    }
    try {
      await navigator.clipboard.writeText(blocks.join('\n\n'));
      toast.success(`Copied all ${blocks.length} scene prompts.`);
    } catch {
      toast.error('Could not copy prompts.');
    }
  };

  const ctaLabel =
    autoImages && autoScripts
      ? `Build ${safeSceneCount} Scenes, Prompts & Scripts`
      : autoImages
      ? `Build ${safeSceneCount} Scenes & Image Prompts`
      : autoScripts
      ? `Build ${safeSceneCount} Scenes & Scripts`
      : `Build ${safeSceneCount} Scenes`;

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={
        phase === 'deck'
          ? `Ready-to-Copy Prompt Deck (${deckScenes.length} Scenes)`
          : phase === 'building'
          ? 'Building Your Storyboard…'
          : 'One-Prompt Story Builder'
      }
      size="lg"
      closeOnBackdrop={!isBuilding}
    >
      {/* ════════════ PHASE A: SETUP ════════════ */}
      {phase === 'setup' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div
            style={{
              fontSize: '13px',
              color: 'var(--text-secondary)',
              lineHeight: 1.5,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '8px',
            }}
          >
            <span>
              Write your story idea once. Bosonfield breaks it into every scene and drafts copy-ready image prompts automatically.
            </span>
            {hasAnyPrompts && (
              <button
                type="button"
                className="bf-btn bf-btn-ghost bf-btn-sm"
                style={{ color: 'var(--accent-primary)', padding: '3px 8px' }}
                onClick={() => {
                  setBuiltScenes(project.scenes);
                  setPhase('deck');
                }}
              >
                <Layers size={13} /> View Prompt Deck
              </button>
            )}
          </div>

          <div>
            <label className="bf-label" htmlFor="sb-prompt">
              Story Prompt
            </label>
            <textarea
              id="sb-prompt"
              className="bf-textarea"
              rows={4}
              autoFocus
              placeholder="e.g. A lone courier wakes inside a flooded neon station at midnight, outruns patrol drones through narrow alleys, and escapes onto a rain-soaked rooftop overlooking the city."
              value={storyPrompt}
              onChange={(e) => setStoryPrompt(e.target.value)}
            />
          </div>

          <div className="studio-form-row">
            <div>
              <span className="bf-label">Number of Scenes</span>
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px' }}>
                {SCENE_COUNT_PRESETS.map((n) => {
                  const active = safeSceneCount === n;
                  return (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setSceneCount(n)}
                      className={`bf-pill font-mono ${active ? 'bf-pill-amber' : ''}`}
                      style={{ cursor: 'pointer', padding: '5px 10px', fontSize: '12px' }}
                    >
                      {n}
                    </button>
                  );
                })}
                <input
                  type="number"
                  min={2}
                  max={12}
                  aria-label="Custom scene count"
                  className="bf-input font-mono"
                  style={{ width: '62px', padding: '4px 8px', fontSize: '12.5px', textAlign: 'center' }}
                  value={sceneCount}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    if (!Number.isNaN(val)) setSceneCount(val);
                  }}
                  onBlur={() => setSceneCount(Math.min(12, Math.max(2, Math.round(sceneCount || 6))))}
                />
              </div>
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                <span className="bf-label" style={{ margin: 0 }}>Seconds / Scene</span>
                <span className="font-mono" style={{ fontSize: '11.5px', color: 'var(--accent-primary)' }}>
                  Total ~{totalRuntime}s
                </span>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                {DURATION_PRESETS.map((sec) => {
                  const active = sceneDuration === sec;
                  return (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => setSceneDuration(sec)}
                      className={`bf-pill font-mono ${active ? 'bf-pill-amber' : ''}`}
                      style={{ cursor: 'pointer', padding: '5px 10px', fontSize: '12px' }}
                    >
                      {sec}s
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="studio-form-row">
            <div>
              <label className="bf-label" htmlFor="sb-style">Visual Style</label>
              <select
                id="sb-style"
                className="bf-select"
                value={styleId}
                onChange={(e) => setStyleId(e.target.value)}
              >
                {STYLE_PRESETS.map((s) => (
                  <option key={s.id} value={s.id}>{s.label}</option>
                ))}
              </select>
            </div>

            <div>
              <span className="bf-label">Include in One Pass</span>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '7px', paddingTop: '2px' }}>
                <label
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '8px',
                    fontSize: '12.5px',
                    color: 'var(--text-primary)',
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={autoImages}
                    onChange={(e) => setAutoImages(e.target.checked)}
                    style={{ accentColor: 'var(--accent-primary)' }}
                  />
                  Generate copy-ready Image Prompts
                </label>
                <label
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '8px',
                    fontSize: '12.5px',
                    color: 'var(--text-secondary)',
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={autoScripts}
                    onChange={(e) => setAutoScripts(e.target.checked)}
                    style={{ accentColor: 'var(--accent-primary)' }}
                  />
                  Also generate Voiceover Scripts
                </label>
              </div>
            </div>
          </div>

          {allCharacters.length > 0 && (
            <div>
              <span className="bf-label">Cast Characters (kept consistent in every scene)</span>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                {allCharacters.map((c) => {
                  const active = selectedCharIds.includes(c.id);
                  const img = c.referenceImages?.[0];
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => toggleChar(c.id)}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '5px 10px',
                        borderRadius: '9999px',
                        fontSize: '12px',
                        border: `1px solid ${active ? 'var(--accent-primary)' : 'var(--border-default)'}`,
                        backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-tertiary)',
                        color: active ? 'var(--accent-primary)' : 'var(--text-secondary)',
                        cursor: 'pointer',
                      }}
                    >
                      {img ? (
                        <img
                          src={img}
                          alt={c.name}
                          style={{ width: '16px', height: '16px', borderRadius: '9999px', objectFit: 'cover' }}
                        />
                      ) : (
                        <UserCheck size={12} />
                      )}
                      {c.name} (@{c.alias})
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {shrinkingCount > 0 ? (
            <div className="bf-banner bf-banner-warn" style={{ fontSize: '12.5px', padding: '10px 12px' }}>
              <span style={{ display: 'inline-flex', alignItems: 'flex-start', gap: '8px' }}>
                <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: '1px', color: 'var(--accent-warning)' }} />
                <span>
                  Shrinking from <strong>{project.scenes.length}</strong> to <strong>{safeSceneCount}</strong> scenes removes{' '}
                  <strong>{shrinkingCount}</strong> trailing {shrinkingCount === 1 ? 'scene' : 'scenes'}
                  {trimmedHaveFrames > 0 ? ` (${trimmedHaveFrames} pasted ${trimmedHaveFrames === 1 ? 'frame' : 'frames'} will be deleted)` : ''} and any attached video clips. Kept scenes (1–{safeSceneCount}) keep their pasted frames & videos.
                </span>
              </span>
            </div>
          ) : (
            <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', lineHeight: 1.45 }}>
              Existing pasted frames & uploaded videos on Scenes 1–{Math.min(project.scenes.length, safeSceneCount)} are preserved automatically.
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', borderTop: '1px solid var(--border-subtle)', paddingTop: '12px' }}>
            <Button variant="secondary" size="sm" onClick={handleClose}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon={<Wand2 size={14} />}
              onClick={handleBuild}
              disabled={!storyPrompt.trim()}
            >
              {ctaLabel}
            </Button>
          </div>
        </div>
      )}

      {/* ════════════ PHASE B: BUILDING ════════════ */}
      {phase === 'building' && progress && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', padding: '12px 0' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            {progress.error ? (
              <AlertTriangle size={20} style={{ color: 'var(--accent-danger)', flexShrink: 0 }} />
            ) : (
              <Loader2 size={20} style={{ color: 'var(--accent-primary)', flexShrink: 0, animation: 'spin 1s linear infinite' }} />
            )}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
              <strong style={{ fontSize: '14px' }}>
                {progress.error ? 'Build interrupted' : progress.label}
              </strong>
              <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                {progress.stage === 'outline'
                  ? 'Step 1: Outlining story beats, settings, and camera choices'
                  : progress.stage === 'images'
                  ? 'Step 2: Drafting consistent, copy-ready image prompts'
                  : 'Step 3: Drafting voiceover narration scripts'}
              </span>
            </div>
          </div>

          <div style={{ height: '8px', borderRadius: '9999px', background: 'var(--bg-tertiary)', overflow: 'hidden' }}>
            <div
              style={{
                width: `${Math.max(6, Math.min(100, progress.percent))}%`,
                height: '100%',
                background: progress.error ? 'var(--accent-danger)' : 'var(--accent-primary)',
                borderRadius: '9999px',
                transition: 'width 250ms ease',
              }}
            />
          </div>

          {progress.error && (
            <div className="bf-banner bf-banner-warn" style={{ fontSize: '12.5px' }}>
              <span>{progress.error}</span>
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '220px', overflowY: 'auto' }}>
            {builtScenes.map((s) => {
              const hasPrompt = Boolean(s.imagePrompt?.assembledPrompt?.trim());
              const hasScript = Boolean(s.script?.narration?.trim());
              return (
                <div
                  key={s.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '7px 10px',
                    borderRadius: '7px',
                    background: 'var(--bg-elevated)',
                    border: '1px solid var(--border-subtle)',
                    fontSize: '12.5px',
                  }}
                >
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    <strong className="font-mono" style={{ color: 'var(--accent-primary)', marginRight: '6px' }}>
                      #{s.sceneNumber}
                    </strong>
                    {s.title}
                  </span>
                  <span style={{ display: 'inline-flex', gap: '5px', flexShrink: 0 }}>
                    <span className="bf-pill bf-pill-green" style={{ fontSize: '10.5px' }}>Story ✓</span>
                    {autoImages && (
                      <span className={`bf-pill ${hasPrompt ? 'bf-pill-green' : ''}`} style={{ fontSize: '10.5px' }}>
                        {hasPrompt ? 'Prompt ✓' : 'Waiting…'}
                      </span>
                    )}
                    {autoScripts && (
                      <span className={`bf-pill ${hasScript ? 'bf-pill-green' : ''}`} style={{ fontSize: '10.5px' }}>
                        {hasScript ? 'VO ✓' : 'Waiting…'}
                      </span>
                    )}
                  </span>
                </div>
              );
            })}
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', borderTop: '1px solid var(--border-subtle)', paddingTop: '12px' }}>
            {progress.error ? (
              <>
                <Button variant="secondary" size="sm" onClick={() => setPhase('setup')}>
                  Back to Setup
                </Button>
                {builtScenes.length > 0 && (
                  <Button variant="primary" size="sm" onClick={() => setPhase('deck')}>
                    View Saved Scenes
                  </Button>
                )}
              </>
            ) : (
              <Button variant="danger" size="sm" icon={<Square size={12} />} onClick={handleCancelBuild}>
                Cancel & Keep Saved Scenes
              </Button>
            )}
          </div>
        </div>
      )}

      {/* ════════════ PHASE C: READY-TO-COPY DECK ════════════ */}
      {phase === 'deck' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '8px',
              fontSize: '12.5px',
              color: 'var(--text-secondary)',
            }}
          >
            <span>
              Copy each prompt straight into Gemini or ChatGPT, then paste the generated frames back into Step 2.
            </span>
            <Button variant="ghost" size="sm" icon={<Sparkles size={13} />} onClick={() => setPhase('setup')} style={{ border: '1px solid var(--border-default)' }}>
              Edit / Rebuild
            </Button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '54dvh', overflowY: 'auto', paddingRight: '4px' }}>
            {deckScenes.map((s, idx) => {
              const promptText = s.imagePrompt?.assembledPrompt?.trim() || '';
              const isCopied = copiedId === s.id;
              return (
                <div
                  key={s.id}
                  style={{
                    padding: '12px',
                    borderRadius: '10px',
                    background: 'var(--bg-elevated)',
                    border: '1px solid var(--border-default)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: '13.5px' }}>
                        <span className="font-mono" style={{ color: 'var(--accent-primary)', marginRight: '6px' }}>
                          Scene {s.sceneNumber}:
                        </span>
                        {s.title}
                      </strong>
                      <span className="bf-pill">{String(s.storyBeat).replace(/_/g, ' ')}</span>
                      <span className="bf-pill font-mono">{s.duration}s</span>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        onOpenScene(idx, promptText ? 2 : 1);
                        onClose();
                      }}
                      style={{ fontSize: '11.5px', padding: '4px 8px', color: 'var(--accent-primary)' }}
                    >
                      Open Scene {s.sceneNumber} →
                    </Button>
                  </div>

                  {s.description && (
                    <div style={{ fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                      {s.description}
                    </div>
                  )}

                  {promptText ? (
                    <>
                      <div
                        className="font-mono"
                        style={{
                          fontSize: '11.5px',
                          lineHeight: 1.5,
                          color: 'var(--text-primary)',
                          background: 'var(--bg-primary)',
                          border: '1px solid var(--border-subtle)',
                          borderRadius: '7px',
                          padding: '8px 10px',
                          maxHeight: '108px',
                          overflowY: 'auto',
                          whiteSpace: 'pre-wrap',
                        }}
                      >
                        {promptText}
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                        <Button
                          variant="secondary"
                          size="sm"
                          icon={isCopied ? <Check size={12} /> : <Copy size={12} />}
                          onClick={() => copyPrompt(s, false)}
                        >
                          {isCopied ? 'Copied!' : 'Copy Prompt'}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          icon={<ExternalLink size={12} />}
                          onClick={() => copyPrompt(s, true)}
                          style={{ border: '1px solid var(--border-default)' }}
                        >
                          Copy & Open Gemini
                        </Button>
                      </div>
                    </>
                  ) : (
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)', fontStyle: 'italic' }}>
                      No image prompt generated for this scene yet — click Open Scene {s.sceneNumber} to generate it.
                    </div>
                  )}
                </div>
              );
            })}
          </div>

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
            <Button
              variant="secondary"
              size="sm"
              icon={<Copy size={13} />}
              onClick={copyAllPrompts}
              disabled={!deckScenes.some((s) => s.imagePrompt?.assembledPrompt?.trim())}
            >
              Copy All Prompts
            </Button>

            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                onOpenScene(0, 2);
                onClose();
              }}
            >
              <span>Start Pasting Frames (Scene 1 · Step 2)</span>
              <ArrowRight size={14} />
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
};
