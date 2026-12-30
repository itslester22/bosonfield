import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Film,
  KeyRound,
  Layers,
  Play,
  Plus,
  RefreshCw,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Video,
  Wand2,
} from 'lucide-react';
import { toast } from 'sonner';
import { db, SceneVideo } from '../db/database';
import { useProjectStore } from '../store/useProjectStore';
import { useCharacterStore } from '../store/useCharacterStore';
import { usePresetStore } from '../store/usePresetStore';
import { useSettingsStore } from '../store/useSettingsStore';
import { useUIStore } from '../store/useUIStore';
import { Scene } from '../types/scene';
import { SHOT_TYPES, CAMERA_MOVEMENTS } from '../data/cameraPresets';
import { LIGHTING_PRESETS } from '../data/lightingPresets';
import { LENS_PRESETS } from '../data/lensPresets';
import { COLOR_GRADES } from '../data/colorGrades';
import { STYLE_PRESETS } from '../data/stylePresets';
import { MOODS } from '../data/moods';
import { NEGATIVE_PROMPT_MODULES } from '../data/negativePrompts';
import { aiClient } from '../api/client';
import {
  assembleImagePrompt,
  computeImageInputSignature as buildImageInputSignature,
  formatCamera,
  formatCharacterSnippets,
  formatLighting,
  resolveSceneCharacters,
} from '../utils/promptAssembler';
import { copyImageDataUrlToClipboard } from '../utils/imageCompression';
import {
  extractBestFinalFrame,
  getVideoBlobMetadata,
} from '../utils/videoFrameExtractor';
import { Button } from '../components/common/Button';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { CopyButton } from '../components/common/CopyButton';
import { ExternalLaunchBar } from '../components/common/ExternalLaunchBar';
import { Modal } from '../components/common/Modal';
import { SceneFrameDropzone } from '../components/common/SceneFrameDropzone';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { AnimaticModal } from '../components/studio/AnimaticModal';
import { ProjectSettingsModal } from '../components/studio/ProjectSettingsModal';
import { SceneCastBar } from '../components/studio/SceneCastBar';
import { Step3ScriptVoice } from '../components/studio/Step3ScriptVoice';
import { StoryBuilderModal } from '../components/studio/StoryBuilderModal';
import { VideoFramePickerModal } from '../components/studio/VideoFramePickerModal';

export type StudioStep = 1 | 2 | 3 | 4;

interface SceneStudioPageProps {
  initialStep?: StudioStep;
  openRigByDefault?: boolean;
}

const DEFAULT_MODIFIERS = [
  '35mm film grain',
  'shallow depth of field',
  'wet reflections',
  'anamorphic bokeh',
  'natural skin texture',
  'volumetric haze',
  'high contrast shadows',
  'sharp focus',
];

const ATMOSPHERE_TAGS = [
  'volumetric fog',
  'god rays',
  'rain streaks',
  'dust motes',
  'steam vents',
  'lens flare',
  'wet mist',
  'heavy rain',
];

const STEP_LABELS: { step: StudioStep; title: string; short: string }[] = [
  { step: 1, title: 'Story & Cinema Rig', short: 'Story & Rig' },
  { step: 2, title: 'Image Prompt & Frame', short: 'Image & Frame' },
  { step: 3, title: 'Script & Voice', short: 'Script & Voice' },
  { step: 4, title: 'Video Motion', short: 'Video Motion' },
];

export const SceneStudioPage: React.FC<SceneStudioPageProps> = ({
  initialStep = 1,
  openRigByDefault = false,
}) => {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();
  const {
    activeProject,
    loadProjectById,
    updateProject,
    updateScene,
    addScene,
    deleteScene,
    reorderScenes,
  } = useProjectStore();
  const { characters, loadCharacters } = useCharacterStore();
  const { customModifiers, loadCustomPresets } = usePresetStore();
  const { getActiveProvider } = useSettingsStore();
  const { activeSceneIndex, setActiveSceneIndex, setActiveProjectId, setActivePage } = useUIStore();

  const [activeStep, setActiveStep] = useState<StudioStep>(initialStep);
  const [rigOpen, setRigOpen] = useState(openRigByDefault);
  const [animaticOpen, setAnimaticOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [storyBuilderState, setStoryBuilderState] = useState<{
    open: boolean;
    phase: 'setup' | 'deck';
  }>({ open: false, phase: 'setup' });
  const [videoFramePreviewOpen, setVideoFramePreviewOpen] = useState(false);
  const [deleteSceneTarget, setDeleteSceneTarget] = useState<Scene | null>(null);

  // Loading & Batch states
  const [isCheckingContinuity, setIsCheckingContinuity] = useState(false);
  const [continuityReport, setContinuityReport] = useState<string | null>(null);

  const [isGeneratingImage, setIsGeneratingImage] = useState(false);
  const [isEnhancingImage, setIsEnhancingImage] = useState(false);
  const [imageTweak, setImageTweak] = useState('');
  const [isTweakingImage, setIsTweakingImage] = useState(false);
  const [imgBatchProgress, setImgBatchProgress] = useState<{ done: number; total: number } | null>(null);
  const cancelImgBatchRef = useRef(false);

  const [isGeneratingVideo, setIsGeneratingVideo] = useState(false);
  const [vidBatchProgress, setVidBatchProgress] = useState<{ done: number; total: number } | null>(null);
  const cancelVidBatchRef = useRef(false);
  const [videoTweaks, setVideoTweaks] = useState<Record<string, string>>({});
  const [tweakingVideoKey, setTweakingVideoKey] = useState<string | null>(null);

  // Uploaded scene video clips + automatic/manual final frame handoff
  const [currentSceneVideo, setCurrentSceneVideo] = useState<SceneVideo | null>(null);
  const [currentSceneVideoUrl, setCurrentSceneVideoUrl] = useState<string | null>(null);
  const [prevSceneVideo, setPrevSceneVideo] = useState<SceneVideo | null>(null);
  const [isExtractingFrame, setIsExtractingFrame] = useState(false);
  const [framePickerState, setFramePickerState] = useState<{
    open: boolean;
    sourceSceneNum: number;
    targetSceneId: string;
    targetSceneNum: number;
    blob: Blob | null;
  }>({ open: false, sourceSceneNum: 1, targetSceneId: '', targetSceneNum: 2, blob: null });
  const prevVideoUploadRef = useRef<HTMLInputElement>(null);
  const currVideoUploadRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setActiveStep(initialStep);
  }, [initialStep]);

  useEffect(() => {
    if (openRigByDefault) setRigOpen(true);
  }, [openRigByDefault]);

  useEffect(() => {
    if (projectId) {
      loadProjectById(projectId);
      loadCharacters();
      loadCustomPresets();
      setActiveProjectId(projectId);
      setActivePage('studio');
    }
  }, [projectId, loadProjectById, loadCharacters, loadCustomPresets, setActiveProjectId, setActivePage]);

  const scenes = activeProject?.scenes || [];
  const safeIndex = Math.min(Math.max(0, activeSceneIndex), Math.max(0, scenes.length - 1));
  const scene = scenes[safeIndex];
  const prevScene = safeIndex > 0 ? scenes[safeIndex - 1] : null;
  const nextScene = safeIndex < scenes.length - 1 ? scenes[safeIndex + 1] : null;

  useEffect(() => {
    if (activeSceneIndex !== safeIndex && scenes.length > 0) {
      setActiveSceneIndex(safeIndex);
    }
  }, [activeSceneIndex, safeIndex, scenes.length, setActiveSceneIndex]);

  // Load current & previous scene uploaded video clips from IndexedDB
  useEffect(() => {
    if (!scene?.id) {
      setCurrentSceneVideo(null);
      setCurrentSceneVideoUrl(null);
      return;
    }
    let active = true;
    let objUrl: string | null = null;
    db.sceneVideos
      .get(scene.id)
      .then((rec) => {
        if (!active) return;
        setCurrentSceneVideo(rec || null);
        if (rec?.blob) {
          objUrl = URL.createObjectURL(rec.blob);
          setCurrentSceneVideoUrl(objUrl);
        } else {
          setCurrentSceneVideoUrl(null);
        }
      })
      .catch(() => {
        if (active) {
          setCurrentSceneVideo(null);
          setCurrentSceneVideoUrl(null);
        }
      });
    return () => {
      active = false;
      if (objUrl) URL.revokeObjectURL(objUrl);
    };
  }, [scene?.id]);

  useEffect(() => {
    if (!prevScene?.id) {
      setPrevSceneVideo(null);
      return;
    }
    let active = true;
    db.sceneVideos
      .get(prevScene.id)
      .then((rec) => {
        if (active) setPrevSceneVideo(rec || null);
      })
      .catch(() => {
        if (active) setPrevSceneVideo(null);
      });
    return () => {
      active = false;
    };
  }, [prevScene?.id]);

  const projectChars = useMemo(
    () =>
      activeProject
        ? characters.filter((c) => (activeProject.characterIds || []).includes(c.id))
        : [],
    [activeProject, characters]
  );

  if (!activeProject || !scene) {
    return <LoadingSpinner label="Loading Scene Studio…" />;
  }

  // Persisted image prompt settings (bug fix — never lost on navigation!)
  const promptSettings = activeProject.promptSettings || {};
  const styleId = promptSettings.styleId || STYLE_PRESETS[0]?.id || 'cinematic';
  const moodId = promptSettings.moodId || MOODS[1]?.id || 'mysterious';
  const selectedModifiers = promptSettings.selectedModifiers || [];
  const activeNegModules = promptSettings.activeNegModules || ['anatomy', 'unwanted_elements'];

  const patchPromptSettings = (patch: Partial<NonNullable<typeof activeProject.promptSettings>>) => {
    updateProject(activeProject.id, {
      promptSettings: {
        ...promptSettings,
        ...patch,
      },
    });
  };

  const allModifierChips = Array.from(new Set([...DEFAULT_MODIFIERS, ...customModifiers]));
  const totalDuration = scenes.reduce((sum, s) => sum + (s.duration || 0), 0);
  const ratioCss = (activeProject.aspectRatio || '9:16').replace(':', ' / ');
  const isVertical = ['9:16', '3:4', '4:5'].includes(activeProject.aspectRatio || '9:16');

  const compiledCamera = formatCamera(scene.camera);
  const compiledLighting = formatLighting(scene.lighting);

  const patchScene = (updates: Partial<Scene>, immediate = false) => {
    updateScene(activeProject.id, scene.id, updates, { immediate });
  };

  const patchCamera = (patch: Partial<Scene['camera']>) => {
    patchScene({ camera: { ...scene.camera, ...patch } });
  };

  const patchLens = (patch: Partial<NonNullable<Scene['camera']['lens']>>) => {
    const base = scene.camera.lens;
    patchScene({
      camera: {
        ...scene.camera,
        lens: {
          focalLength: patch.focalLength ?? base?.focalLength ?? 35,
          aperture: patch.aperture ?? base?.aperture ?? 2.8,
          type: patch.type ?? base?.type ?? 'spherical',
          brand: patch.brand ?? base?.brand ?? 'Zeiss',
        },
      },
    });
  };

  const patchLighting = (patch: Partial<Scene['lighting']>) => {
    patchScene({ lighting: { ...scene.lighting, ...patch } });
  };

  const activeProvider = getActiveProvider();
  const missingApiKey =
    activeProvider &&
    activeProvider.id !== 'ollama' &&
    activeProvider.id !== '9router' &&
    !activeProvider.apiKey?.trim();
  const missingModel = activeProvider && !activeProvider.model?.trim();
  const missingApiSetup = Boolean(missingApiKey || missingModel);

  const effectiveSceneChars = resolveSceneCharacters(scene, projectChars);
  const effectiveSceneCharIds = effectiveSceneChars.map((c) => c.id);

  const sceneCastRefImages = effectiveSceneChars.flatMap((c) => {
    const imgs = (c.referenceImages || []).filter(Boolean);
    return imgs.map((src, idx) => ({
      id: `${c.id}_ref_${idx}`,
      alias: c.alias,
      label: imgs.length > 1 ? `@${c.alias} #${idx + 1}` : `@${c.alias}`,
      src,
    }));
  });

  const handleCopyRefImage = async (src: string, label: string) => {
    try {
      await copyImageDataUrlToClipboard(src);
      toast.success(`Copied ${label} reference image — paste with Ctrl+V in Gemini / ChatGPT.`);
    } catch (err: any) {
      toast.error(err?.message || 'Could not copy image to clipboard.');
    }
  };

  const saveSceneVideo = async (targetSceneId: string, file: File): Promise<SceneVideo> => {
    if (!file.type.startsWith('video/')) {
      throw new Error('Please upload a video file (MP4, WebM, or MOV).');
    }
    const meta = await getVideoBlobMetadata(file);
    const record: SceneVideo = {
      sceneId: targetSceneId,
      projectId: activeProject.id,
      blob: file,
      filename: file.name,
      mimeType: file.type,
      duration: meta.duration,
      width: meta.width,
      height: meta.height,
      updatedAt: new Date(),
    };
    await db.sceneVideos.put(record);
    if (targetSceneId === scene.id) {
      setCurrentSceneVideo(record);
      setCurrentSceneVideoUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return URL.createObjectURL(file);
      });
    } else if (prevScene && targetSceneId === prevScene.id) {
      setPrevSceneVideo(record);
    }
    return record;
  };

  const handleAutoExtractToScene = async (
    videoBlob: Blob,
    sourceSceneNum: number,
    targetSceneId: string,
    targetSceneNum: number
  ) => {
    setIsExtractingFrame(true);
    const toastId = toast.loading(`Finding sharpest final frame from Scene ${sourceSceneNum}…`);
    try {
      const result = await extractBestFinalFrame(videoBlob);
      await updateScene(
        activeProject.id,
        targetSceneId,
        { generatedImageUrl: result.dataUrl },
        { immediate: true }
      );
      toast.success(
        `Set Scene ${targetSceneNum} frame from Scene ${sourceSceneNum} (${result.time.toFixed(2)}s)!`,
        { id: toastId }
      );
    } catch (err: any) {
      toast.error(err?.message || 'Failed to extract final frame.', { id: toastId });
    } finally {
      setIsExtractingFrame(false);
    }
  };

  const handleUploadPrevVideoAndExtract = async (file: File) => {
    if (!prevScene) return;
    try {
      const rec = await saveSceneVideo(prevScene.id, file);
      await handleAutoExtractToScene(rec.blob, prevScene.sceneNumber, scene.id, scene.sceneNumber);
    } catch (err: any) {
      toast.error(err?.message || 'Could not save video.');
    }
  };

  const handleUploadCurrentVideo = async (file: File) => {
    const toastId = toast.loading(`Saving Scene ${scene.sceneNumber} video clip…`);
    try {
      const rec = await saveSceneVideo(scene.id, file);
      toast.success(`Saved "${rec.filename}" (${rec.duration.toFixed(1)}s).`, { id: toastId });
    } catch (err: any) {
      toast.error(err?.message || 'Could not save video.', { id: toastId });
    }
  };

  const handleDeleteCurrentVideo = async () => {
    await db.sceneVideos.delete(scene.id);
    setCurrentSceneVideo(null);
    setCurrentSceneVideoUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    toast.success(`Removed Scene ${scene.sceneNumber} video clip.`);
  };

  const toggleProjectCharacter = async (charId: string) => {
    const curr = activeProject.characterIds || [];
    const exists = curr.includes(charId);
    const nextProjectChars = exists
      ? curr.filter((id) => id !== charId)
      : [...curr, charId];

    // Keep explicit scene overrides tidy when removing a character from the project
    const updatedScenes = exists
      ? scenes.map((s) =>
          Array.isArray(s.characterIds)
            ? { ...s, characterIds: s.characterIds.filter((id) => id !== charId) }
            : s
        )
      : scenes;

    await updateProject(
      activeProject.id,
      { characterIds: nextProjectChars, scenes: updatedScenes },
      { immediate: true }
    );
  };

  const toggleSceneCharacter = async (charId: string) => {
    const base = Array.isArray(scene.characterIds)
      ? scene.characterIds
      : effectiveSceneCharIds;
    const next = base.includes(charId)
      ? base.filter((id) => id !== charId)
      : [...base, charId];
    await patchScene({ characterIds: next }, true);
  };

  const computeImageInputSignature = (targetScene: Scene, charIds: string[]) =>
    buildImageInputSignature({
      scene: targetScene,
      charIds,
      styleId,
      moodId,
      modifiers: selectedModifiers,
      aspectRatio: activeProject.aspectRatio || '9:16',
    });

  const sortedIdsEqual = (a: string[], b: string[]) => {
    const sa = [...a].sort();
    const sb = [...b].sort();
    return sa.length === sb.length && sa.every((v, i) => v === sb[i]);
  };

  const currentImageSig = computeImageInputSignature(scene, effectiveSceneCharIds);

  const imagePromptStaleReason = (() => {
    const ip = scene.imagePrompt;
    if (!ip?.assembledPrompt?.trim()) return null;

    if (Array.isArray(ip.usedCharacterIds)) {
      if (!sortedIdsEqual(ip.usedCharacterIds, effectiveSceneCharIds)) {
        return 'Cast changed — this prompt does not match your current scene cast yet.';
      }
    } else if (effectiveSceneChars.length > 0) {
      const hay = `${ip.characterSnippet || ''} ${ip.assembledPrompt || ''}`.toLowerCase();
      const missingChar = effectiveSceneChars.some((c) => {
        const nameLower = c.name.toLowerCase();
        const firstToken = nameLower.split(/[\s,]+/).find((t) => t.length >= 3) || nameLower;
        return !hay.includes(firstToken) && !hay.includes(c.alias.toLowerCase());
      });
      if (missingChar) {
        return 'Cast changed — this prompt does not appear to include your assigned character yet.';
      }
    }

    if (ip.inputSignature && ip.inputSignature !== currentImageSig) {
      return 'Story, style, or Cinema Rig changed since this prompt was generated.';
    }
    return null;
  })();

  const videoCastOutdated = Boolean(
    scene.videoPrompt &&
      Array.isArray(scene.videoPrompt.usedCharacterIds) &&
      !sortedIdsEqual(scene.videoPrompt.usedCharacterIds, effectiveSceneCharIds)
  );

  const buildLocalAssembledPrompt = () => {
    const stylePreset = STYLE_PRESETS.find((s) => s.id === styleId);
    const moodPreset = MOODS.find((m) => m.id === moodId);
    return assembleImagePrompt({
      characterSnippet: formatCharacterSnippets(effectiveSceneChars),
      setting: scene.setting,
      action: scene.action,
      camera: scene.camera,
      lighting: scene.lighting,
      stylePresetText: stylePreset?.promptText,
      moodKeywords: moodPreset?.keywords || scene.mood,
      modifiers: selectedModifiers,
      aspectRatio: activeProject.aspectRatio || '9:16',
    });
  };

  const getNegativeString = () =>
    activeNegModules
      .flatMap((key) => (NEGATIVE_PROMPT_MODULES as Record<string, string[]>)[key] || [])
      .join(', ');

  const allScenesBlank = scenes.every(
    (s) => !s.description?.trim() && !s.setting?.trim() && !s.action?.trim()
  );
  const anySceneHasImagePrompt = scenes.some((s) =>
    Boolean(s.imagePrompt?.assembledPrompt?.trim())
  );

  // ── Step 1 Actions ──
  const handleCheckContinuity = async () => {
    setIsCheckingContinuity(true);
    setContinuityReport(null);
    const toastId = toast.loading('Checking visual & story continuity…');
    try {
      const summary = scenes
        .map(
          (s) =>
            `Scene ${s.sceneNumber} (${s.title}): Setting="${s.setting}" | Action="${s.action}" | Light=${s.lighting.setup} ${s.lighting.temperature}K`
        )
        .join('\n');
      const report = await aiClient.chat([
        {
          role: 'system',
          content:
            'You are a script supervisor checking a short-video storyboard for continuity errors (wardrobe, lighting jumps, time-of-day shifts, missing props, weak transitions). Respond in concise bullet points.',
        },
        { role: 'user', content: `Project: ${activeProject.name}\nCast: ${formatCharacterSnippets(projectChars) || 'None'}\n\n${summary}` },
      ]);
      setContinuityReport(report);
      toast.success('Continuity report ready.', { id: toastId });
    } catch (err: any) {
      toast.error(err.message || 'Continuity check failed.', { id: toastId });
    } finally {
      setIsCheckingContinuity(false);
    }
  };

  // ── Step 2 Actions ──
  const generateImageForScene = async (targetScene: Scene, prevPrompt?: string) => {
    const stylePreset = STYLE_PRESETS.find((s) => s.id === styleId);
    const moodPreset = MOODS.find((m) => m.id === moodId);
    const matchedChars = resolveSceneCharacters(targetScene, projectChars);
    const charSnippet = formatCharacterSnippets(matchedChars);
    const charImgs = matchedChars.flatMap((c) => c.referenceImages || []).slice(0, 3);

    const res = await aiClient.generateImagePrompt({
      sceneNumber: targetScene.sceneNumber,
      sceneBeat: String(targetScene.storyBeat),
      sceneDescription: targetScene.description || targetScene.title,
      setting: targetScene.setting,
      action: targetScene.action,
      mood: moodPreset?.keywords || targetScene.mood,
      cameraConfig: formatCamera(targetScene.camera),
      lightingConfig: formatLighting(targetScene.lighting),
      stylePreset: stylePreset?.promptText || stylePreset?.label || '',
      characterSnippet: charSnippet,
      characterImages: charImgs,
      customModifiers: selectedModifiers,
      negativePrompt: getNegativeString(),
      aspectRatio: activeProject.aspectRatio || '9:16',
      previousScenePrompt: prevPrompt,
    });

    const charIds = matchedChars.map((c) => c.id);
    const inputSignature = computeImageInputSignature(targetScene, charIds);

    await updateScene(
      activeProject.id,
      targetScene.id,
      {
        imagePrompt: {
          ...res,
          id: targetScene.imagePrompt?.id || `imgp_${Date.now()}_${targetScene.sceneNumber}`,
          sceneId: targetScene.id,
          usedCharacterIds: charIds,
          inputSignature,
          createdAt: new Date(),
        },
      },
      { immediate: true }
    );
    return res.assembledPrompt;
  };

  const handleGenerateImagePrompt = async () => {
    setIsGeneratingImage(true);
    const toastId = toast.loading(`Drafting Scene ${scene.sceneNumber} image prompt…`);
    try {
      const prev = safeIndex > 0 ? scenes[safeIndex - 1]?.imagePrompt?.assembledPrompt : undefined;
      await generateImageForScene(scene, prev);
      toast.success('Image prompt generated with full Cinema Rig.', { id: toastId });
    } catch (err: any) {
      toast.error(err.message || 'Image prompt failed.', { id: toastId });
    } finally {
      setIsGeneratingImage(false);
    }
  };

  const handleBatchImagePrompts = async () => {
    const missing = scenes.filter((s) => !s.imagePrompt?.assembledPrompt?.trim());
    if (missing.length === 0) {
      toast.info('All scenes already have image prompts.');
      return;
    }
    cancelImgBatchRef.current = false;
    setImgBatchProgress({ done: 0, total: missing.length });
    let completed = 0;
    let lastPrompt: string | undefined;
    try {
      for (const s of missing) {
        if (cancelImgBatchRef.current) break;
        const idx = scenes.findIndex((sc) => sc.id === s.id);
        const prevPrompt =
          lastPrompt || (idx > 0 ? scenes[idx - 1]?.imagePrompt?.assembledPrompt : undefined);
        lastPrompt = await generateImageForScene(s, prevPrompt);
        completed += 1;
        setImgBatchProgress({ done: completed, total: missing.length });
      }
      if (cancelImgBatchRef.current) {
        toast.info(`Stopped after ${completed}/${missing.length} prompts (saved).`);
      } else {
        toast.success(`Generated ${completed} image prompts.`);
      }
    } catch (err: any) {
      toast.error(`Saved ${completed}/${missing.length}, then failed: ${err.message}`);
    } finally {
      setImgBatchProgress(null);
    }
  };

  const handleEnhanceImagePrompt = async () => {
    const current = scene.imagePrompt?.assembledPrompt || buildLocalAssembledPrompt();
    if (!current.trim()) return;
    setIsEnhancingImage(true);
    const toastId = toast.loading('Enhancing prompt detail…');
    try {
      const enhanced = await aiClient.enhancePromptText(current);
      patchScene({
        imagePrompt: {
          ...(scene.imagePrompt || {
            id: `imgp_${Date.now()}`,
            sceneId: scene.id,
            characterSnippet: '',
            settingDescription: scene.setting,
            actionDescription: scene.action,
            cameraAngle: compiledCamera,
            lightingSetup: compiledLighting,
            mood: scene.mood,
            artStyle: styleId,
            modifiers: selectedModifiers,
            negativePrompt: getNegativeString(),
            assembledPrompt: current,
            aiEnhancedPrompt: null,
            targetGenerator: 'gemini',
            createdAt: new Date(),
          }),
          assembledPrompt: enhanced,
          aiEnhancedPrompt: enhanced,
        },
      }, true);
      toast.success('Prompt enhanced.', { id: toastId });
    } catch (err: any) {
      toast.error(err.message || 'Enhancement failed.', { id: toastId });
    } finally {
      setIsEnhancingImage(false);
    }
  };

  const handleTweakImagePrompt = async () => {
    const current = scene.imagePrompt?.assembledPrompt || '';
    if (!current.trim() || !imageTweak.trim()) return;
    setIsTweakingImage(true);
    const toastId = toast.loading('Applying tweak…');
    try {
      const updated = await aiClient.tweakPrompt(current, imageTweak.trim(), 'image');
      patchScene({ imagePrompt: { ...scene.imagePrompt!, assembledPrompt: updated } }, true);
      setImageTweak('');
      toast.success('Prompt updated.', { id: toastId });
    } catch (err: any) {
      toast.error(err.message || 'Tweak failed.', { id: toastId });
    } finally {
      setIsTweakingImage(false);
    }
  };

  // ── Step 4 Actions ──
  const generateVideoForScene = async (targetScene: Scene, prevContinuity?: string) => {
    const matchedChars = resolveSceneCharacters(targetScene, projectChars);
    const charSnippet = formatCharacterSnippets(matchedChars);
    const charImgs = matchedChars.flatMap((c) => c.referenceImages || []).slice(0, 3);

    const res = await aiClient.generateVideoPrompt({
      sceneNumber: targetScene.sceneNumber,
      sceneDescription: targetScene.description || targetScene.title,
      setting: targetScene.setting,
      action: targetScene.action,
      cameraConfig: formatCamera(targetScene.camera),
      lightingConfig: formatLighting(targetScene.lighting),
      characterSnippet: charSnippet,
      characterImages: charImgs,
      sceneImage: targetScene.generatedImageUrl || undefined,
      continuityNote: prevContinuity,
      aspectRatio: activeProject.aspectRatio || '9:16',
    });

    const charIds = matchedChars.map((c) => c.id);

    await updateScene(
      activeProject.id,
      targetScene.id,
      {
        videoPrompt: {
          ...res,
          id: targetScene.videoPrompt?.id || `vidp_${Date.now()}_${targetScene.sceneNumber}`,
          sceneId: targetScene.id,
          usedCharacterIds: charIds,
          createdAt: new Date(),
        },
      },
      { immediate: true }
    );
    return res.continuityNote;
  };

  const handleGenerateVideoPrompts = async () => {
    setIsGeneratingVideo(true);
    const toastId = toast.loading(`Generating motion prompts for Scene ${scene.sceneNumber}…`);
    try {
      const prevNote = safeIndex > 0 ? scenes[safeIndex - 1]?.videoPrompt?.continuityNote : undefined;
      await generateVideoForScene(scene, prevNote);
      toast.success('Video motion prompts generated.', { id: toastId });
    } catch (err: any) {
      toast.error(err.message || 'Video prompt generation failed.', { id: toastId });
    } finally {
      setIsGeneratingVideo(false);
    }
  };

  const handleBatchVideoPrompts = async () => {
    const missing = scenes.filter((s) => !s.videoPrompt?.veoPrompt?.trim());
    if (missing.length === 0) {
      toast.info('Every scene already has video prompts.');
      return;
    }
    cancelVidBatchRef.current = false;
    setVidBatchProgress({ done: 0, total: missing.length });
    let completed = 0;
    let lastNote: string | undefined;
    try {
      for (const s of missing) {
        if (cancelVidBatchRef.current) break;
        lastNote = await generateVideoForScene(s, lastNote);
        completed += 1;
        setVidBatchProgress({ done: completed, total: missing.length });
      }
      if (cancelVidBatchRef.current) {
        toast.info(`Stopped after ${completed}/${missing.length} scenes (saved).`);
      } else {
        toast.success(`Generated video prompts for ${completed} scenes.`);
      }
    } catch (err: any) {
      toast.error(`Saved ${completed}/${missing.length}, then failed: ${err.message}`);
    } finally {
      setVidBatchProgress(null);
    }
  };

  const patchVideoField = (field: 'veoPrompt' | 'klingPrompt' | 'wanLtxPrompt' | 'runwayPrompt' | 'generalPrompt' | 'continuityNote', value: string) => {
    const vp = scene.videoPrompt || {
      id: `vidp_${Date.now()}`,
      sceneId: scene.id,
      veoPrompt: '',
      runwayPrompt: '',
      klingPrompt: '',
      wanLtxPrompt: '',
      generalPrompt: '',
      motionBreakdown: { seconds_0_3: '', seconds_3_7: '', seconds_7_10: '' },
      camera: { type: scene.camera.shotType, movement: scene.camera.movement, speed: scene.camera.movementSpeed },
      continuityNote: '',
      createdAt: new Date(),
    };
    patchScene({ videoPrompt: { ...vp, [field]: value } });
  };

  const handleTweakVideo = async (
    key: 'veoPrompt' | 'klingPrompt' | 'wanLtxPrompt' | 'runwayPrompt' | 'generalPrompt'
  ) => {
    const current = scene.videoPrompt?.[key] || '';
    const instruction = videoTweaks[key]?.trim();
    if (!current || !instruction) return;
    setTweakingVideoKey(key);
    try {
      const updated = await aiClient.tweakPrompt(current, instruction, 'video');
      patchVideoField(key, updated);
      setVideoTweaks((prev) => ({ ...prev, [key]: '' }));
      toast.success('Motion prompt tweaked.');
    } catch (err: any) {
      toast.error(err.message || 'Tweak failed.');
    } finally {
      setTweakingVideoKey(null);
    }
  };

  const moveScene = async (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= scenes.length) return;
    const next = [...scenes];
    const [item] = next.splice(idx, 1);
    next.splice(target, 0, item);
    await reorderScenes(activeProject.id, next);
    setActiveSceneIndex(target);
  };

  const handleAddScene = async () => {
    const created = await addScene(activeProject.id, scene.id);
    if (created) {
      setActiveSceneIndex(created.sceneNumber - 1);
      toast.success(`Added Scene ${created.sceneNumber}.`);
    }
  };

  const goPrevStep = () => {
    if (activeStep > 1) {
      setActiveStep((activeStep - 1) as StudioStep);
    } else if (safeIndex > 0) {
      setActiveSceneIndex(safeIndex - 1);
      setActiveStep(4);
    }
  };

  const goNextStep = () => {
    if (activeStep < 4) {
      setActiveStep((activeStep + 1) as StudioStep);
    } else if (safeIndex < scenes.length - 1) {
      setActiveSceneIndex(safeIndex + 1);
      setActiveStep(1);
    } else {
      navigate(`/project/${activeProject.id}/export`);
    }
  };

  const imagePromptValue = scene.imagePrompt?.assembledPrompt || '';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      {/* Top Studio Header */}
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', minWidth: 0 }}>
          <h2 className="font-display" style={{ margin: 0, fontSize: '1.3rem', fontWeight: 700 }}>
            {activeProject.name}
          </h2>
          <span className="bf-pill bf-pill-amber font-mono">{activeProject.aspectRatio || '9:16'}</span>
          <span className="bf-pill font-mono">{scenes.length} scenes · {totalDuration}s</span>
          {activeProject.isDemo && <span className="bf-pill bf-pill-green">Sample Project</span>}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
          <Button variant="secondary" size="sm" icon={<Play size={13} />} onClick={() => setAnimaticOpen(true)}>
            Animatic
          </Button>
          <Button variant="secondary" size="sm" icon={<Settings size={13} />} onClick={() => setSettingsOpen(true)}>
            Project
          </Button>
          <Button
            variant="ghost"
            size="sm"
            icon={<Download size={13} />}
            onClick={() => navigate(`/project/${activeProject.id}/export`)}
            style={{ border: '1px solid var(--border-default)' }}
          >
            Export
          </Button>
        </div>
      </div>

      {/* Filmstrip Scene Rail */}
      <div className="scene-rail" role="tablist" aria-label="Project scenes">
        {scenes.map((s, idx) => {
          const isCurrent = idx === safeIndex;
          const dStory = Boolean(s.description?.trim() || s.action?.trim());
          const dImg = Boolean(s.generatedImageUrl);
          const dScript = Boolean(s.script?.narration?.trim());
          const dVid = Boolean(s.videoPrompt?.veoPrompt?.trim() || s.videoPrompt?.klingPrompt?.trim());

          return (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={isCurrent}
              className={`scene-tile ${isCurrent ? 'active' : ''}`}
              onClick={() => setActiveSceneIndex(idx)}
            >
              <div
                className="scene-tile-thumb"
                style={{ aspectRatio: isVertical ? '4 / 5' : '16 / 9', maxHeight: '92px' }}
              >
                {s.generatedImageUrl ? (
                  <img src={s.generatedImageUrl} alt={s.title} />
                ) : (
                  <span style={{ opacity: 0.6 }}>S{s.sceneNumber}</span>
                )}
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '4px' }}>
                <span className="font-mono" style={{ fontSize: '10.5px', color: isCurrent ? 'var(--accent-primary)' : 'var(--text-muted)', fontWeight: 600 }}>
                  #{s.sceneNumber} · {s.duration}s
                </span>
                <span className="completion-dots" title="Story · Frame · Script · Video">
                  <span className={`completion-dot ${dStory ? 'done' : ''}`} />
                  <span className={`completion-dot ${dImg ? 'done' : s.imagePrompt?.assembledPrompt ? 'partial' : ''}`} />
                  <span className={`completion-dot ${dScript ? 'done' : ''}`} />
                  <span className={`completion-dot ${dVid ? 'done' : ''}`} />
                </span>
              </div>
              <div
                style={{
                  fontSize: '12px',
                  fontWeight: 600,
                  color: 'var(--text-primary)',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {s.title}
              </div>
            </button>
          );
        })}

        <button
          type="button"
          className="scene-tile"
          onClick={handleAddScene}
          style={{
            flex: '0 0 110px',
            alignItems: 'center',
            justifyContent: 'center',
            borderStyle: 'dashed',
            color: 'var(--text-muted)',
          }}
        >
          <Plus size={18} />
          <span style={{ fontSize: '12px', fontWeight: 600 }}>Add Scene</span>
        </button>
      </div>

      {/* Selected Scene Utility Bar */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          padding: '8px 12px',
          borderRadius: '8px',
          backgroundColor: 'var(--bg-card)',
          border: '1px solid var(--border-subtle)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <span className="font-mono" style={{ fontSize: '12px', color: 'var(--accent-primary)', fontWeight: 600 }}>
            SCENE {scene.sceneNumber} / {scenes.length}
          </span>
          <span style={{ fontSize: '13.5px', fontWeight: 600 }}>{scene.title}</span>
          <span className="bf-pill">{String(scene.storyBeat).replace(/_/g, ' ')}</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => moveScene(safeIndex, -1)}
            disabled={safeIndex === 0}
            aria-label="Move scene earlier"
            style={{ padding: '5px' }}
          >
            <ChevronLeft size={14} />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => moveScene(safeIndex, 1)}
            disabled={safeIndex === scenes.length - 1}
            aria-label="Move scene later"
            style={{ padding: '5px' }}
          >
            <ChevronRight size={14} />
          </Button>
          {scenes.length > 1 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setDeleteSceneTarget(scene)}
              aria-label="Delete scene"
              style={{ padding: '5px', color: 'var(--accent-danger)' }}
            >
              <Trash2 size={14} />
            </Button>
          )}
        </div>
      </div>

      {/* API Key / Model Missing Banner */}
      {missingApiSetup && (
        <div className="bf-banner bf-banner-warn">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <KeyRound size={14} style={{ color: 'var(--accent-warning)', flexShrink: 0 }} />
            <span>
              {missingApiKey && missingModel
                ? <>No API key or Model ID set for <strong>{activeProvider.name}</strong>. AI generation requires both (<strong>Assemble Free</strong> still works offline).</>
                : missingModel
                ? <>No Model ID set for <strong>{activeProvider.name}</strong>. Enter one in Settings for AI generation (<strong>Assemble Free</strong> still works offline).</>
                : <>No API key set for <strong>{activeProvider.name}</strong>. AI generation requires a key (<strong>Assemble Free</strong> still works offline).</>}
            </span>
          </span>
          <Button variant="secondary" size="sm" onClick={() => navigate('/settings')}>
            Open Settings
          </Button>
        </div>
      )}

      {/* 4-Step Sequential Tabs */}
      <nav className="studio-stepper" aria-label="Scene workflow steps">
        {STEP_LABELS.map(({ step, title }) => {
          const isActive = activeStep === step;
          const isDone =
            (step === 1 && Boolean(scene.setting?.trim() && scene.action?.trim())) ||
            (step === 2 && Boolean(scene.generatedImageUrl)) ||
            (step === 3 && Boolean(scene.script?.narration?.trim())) ||
            (step === 4 && Boolean(scene.videoPrompt?.veoPrompt?.trim()));
          return (
            <button
              key={step}
              type="button"
              className={`step-tab ${isActive ? 'active' : ''} ${isDone && !isActive ? 'done' : ''}`}
              onClick={() => setActiveStep(step)}
            >
              <span className="step-tab-num">
                {isDone && !isActive ? <Check size={13} strokeWidth={2.8} /> : step}
              </span>
              <span style={{ fontSize: '12.5px', fontWeight: 600, lineHeight: 1.2 }}>{title}</span>
            </button>
          );
        })}
      </nav>

      {/* ════════════ STEP 1: STORY & CINEMA RIG ════════════ */}
      {activeStep === 1 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {allScenesBlank && (
            <div
              className="bf-panel"
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px',
                borderColor: 'var(--border-accent)',
                background:
                  'radial-gradient(circle at 92% 20%, rgba(232,155,60,0.14), transparent 55%), var(--bg-elevated)',
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', minWidth: '220px', flex: 1 }}>
                <strong style={{ fontSize: '13.5px', color: 'var(--text-primary)' }}>
                  Write your story once — fill every scene automatically
                </strong>
                <span style={{ fontSize: '12.5px', color: 'var(--text-secondary)' }}>
                  Pick 2–12 scenes, drop in your idea, and get copy-ready image prompts for every beat in one pass.
                </span>
              </div>
              <Button
                variant="primary"
                size="sm"
                icon={<Wand2 size={13} />}
                onClick={() => setStoryBuilderState({ open: true, phase: 'setup' })}
              >
                Open Story Builder
              </Button>
            </div>
          )}

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              <Button
                variant="primary"
                size="sm"
                icon={<Wand2 size={13} />}
                onClick={() => setStoryBuilderState({ open: true, phase: 'setup' })}
              >
                Story Builder (1-Prompt)
              </Button>
              {anySceneHasImagePrompt && (
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Layers size={13} />}
                  onClick={() => setStoryBuilderState({ open: true, phase: 'deck' })}
                >
                  Quick Copy Deck
                </Button>
              )}
              <Button
                variant="ghost"
                size="sm"
                onClick={handleCheckContinuity}
                disabled={isCheckingContinuity}
                style={{ border: '1px solid var(--border-default)' }}
              >
                {isCheckingContinuity ? 'Checking…' : 'Check Continuity'}
              </Button>
            </div>
            <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
              Next: generate your static frame prompt in Step 2.
            </span>
          </div>

          {continuityReport && (
            <div className="bf-panel-elevated" style={{ borderLeft: '3px solid var(--accent-primary)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                <strong style={{ fontSize: '13px' }}>Continuity Report</strong>
                <button
                  type="button"
                  onClick={() => setContinuityReport(null)}
                  style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '12px' }}
                >
                  Dismiss
                </button>
              </div>
              <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)', whiteSpace: 'pre-wrap', lineHeight: 1.5 }}>
                {continuityReport}
              </div>
            </div>
          )}

          <div className="bf-panel" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <SceneCastBar
              project={activeProject}
              scene={scene}
              allCharacters={characters}
              activeSceneCharIds={effectiveSceneCharIds}
              mode="story"
              onToggleProjectChar={toggleProjectCharacter}
              onToggleSceneChar={toggleSceneCharacter}
              onInsertAlias={(alias) =>
                patchScene({
                  action: `${scene.action ? `${scene.action} ` : ''}@${alias} `,
                })
              }
              onNavigateCharacters={() => navigate('/characters')}
            />

            <div className="studio-form-row-3">
              <div>
                <label className="bf-label" htmlFor="st-title">Scene Title</label>
                <input
                  id="st-title"
                  className="bf-input"
                  value={scene.title}
                  onChange={(e) => patchScene({ title: e.target.value })}
                />
              </div>
              <div>
                <label className="bf-label" htmlFor="st-beat">Story Beat</label>
                <select
                  id="st-beat"
                  className="bf-select"
                  value={String(scene.storyBeat)}
                  onChange={(e) => patchScene({ storyBeat: e.target.value })}
                >
                  <option value="hook">Hook</option>
                  <option value="setup">Setup</option>
                  <option value="rising_action">Rising Action</option>
                  <option value="climax">Climax</option>
                  <option value="resolution">Resolution</option>
                  <option value="ending">Ending</option>
                </select>
              </div>
              <div>
                <label className="bf-label" htmlFor="st-dur">Duration (seconds)</label>
                <input
                  id="st-dur"
                  type="number"
                  min={2}
                  max={60}
                  className="bf-input font-mono"
                  value={scene.duration}
                  onChange={(e) => patchScene({ duration: Math.max(2, Number(e.target.value) || 10) })}
                />
              </div>
            </div>

            <div>
              <label className="bf-label" htmlFor="st-desc">What Happens (Story Summary)</label>
              <textarea
                id="st-desc"
                className="bf-textarea"
                rows={2}
                placeholder="Brief beat summary for this scene…"
                value={scene.description}
                onChange={(e) => patchScene({ description: e.target.value })}
              />
            </div>

            <div className="studio-equal-grid">
              <div>
                <label className="bf-label" htmlFor="st-setting">Setting / Environment</label>
                <textarea
                  id="st-setting"
                  className="bf-textarea"
                  rows={3}
                  placeholder="Location, time of day, weather, key background props…"
                  value={scene.setting}
                  onChange={(e) => patchScene({ setting: e.target.value })}
                />
              </div>
              <div>
                <label className="bf-label" htmlFor="st-action">
                  Visual Action (Pose & Motion)
                </label>
                <textarea
                  id="st-action"
                  className="bf-textarea"
                  rows={3}
                  placeholder="What is the subject doing? Use @alias to inject Cast consistency…"
                  value={scene.action}
                  onChange={(e) => patchScene({ action: e.target.value })}
                />
              </div>
            </div>

            <div className="studio-form-row">
              <div>
                <label className="bf-label" htmlFor="st-mood">Scene Mood</label>
                <input
                  id="st-mood"
                  className="bf-input"
                  placeholder="tense, quiet, triumphant…"
                  value={scene.mood}
                  onChange={(e) => patchScene({ mood: e.target.value })}
                />
              </div>
              <div>
                <label className="bf-label" htmlFor="st-notes">Director Notes (Private)</label>
                <input
                  id="st-notes"
                  className="bf-input"
                  placeholder="Editing reminder or shot reference…"
                  value={scene.notes}
                  onChange={(e) => patchScene({ notes: e.target.value })}
                />
              </div>
            </div>
          </div>

          {/* Full Cinema Rig (Progressive Disclosure — 100% wired into AI prompts!) */}
          <details
            className="bf-disclosure"
            open={rigOpen}
            onToggle={(e) => setRigOpen((e.currentTarget as HTMLDetailsElement).open)}
          >
            <summary>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                <Film size={15} style={{ color: 'var(--accent-primary)' }} />
                Cinema Rig & Lighting Controls
                <span style={{ fontWeight: 400, fontSize: '12px', color: 'var(--text-muted)' }}>
                  ({scene.camera.shotType} · {scene.camera.lens?.focalLength || 35}mm f/{scene.camera.lens?.aperture || 2.8} · {scene.lighting.setup.replace(/_/g, ' ')} {scene.lighting.temperature}K)
                </span>
              </span>
              <ChevronDown size={15} style={{ color: 'var(--text-muted)' }} />
            </summary>
            <div className="bf-disclosure-content" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div className="studio-form-row-3">
                <div>
                  <label className="bf-label" htmlFor="rig-shot">Shot Type</label>
                  <select id="rig-shot" className="bf-select" value={scene.camera.shotType} onChange={(e) => patchCamera({ shotType: e.target.value })}>
                    {SHOT_TYPES.map((s) => (
                      <option key={s.id} value={s.abbr || s.id}>{s.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="bf-label" htmlFor="rig-angle">Camera Angle</label>
                  <select id="rig-angle" className="bf-select" value={scene.camera.angle} onChange={(e) => patchCamera({ angle: e.target.value })}>
                    {['eye_level', 'low', 'high', 'birds_eye', 'worms_eye', 'dutch', 'overhead', 'ground_level'].map((a) => (
                      <option key={a} value={a}>{a.replace(/_/g, ' ')}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="bf-label" htmlFor="rig-mov">Movement & Speed</label>
                  <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: '6px' }}>
                    <select id="rig-mov" className="bf-select" value={scene.camera.movement} onChange={(e) => patchCamera({ movement: e.target.value })}>
                      {CAMERA_MOVEMENTS.map((m) => (
                        <option key={m.id} value={m.id}>{m.label}</option>
                      ))}
                    </select>
                    <select className="bf-select" value={scene.camera.movementSpeed} onChange={(e) => patchCamera({ movementSpeed: e.target.value as any })}>
                      <option value="slow">Slow</option>
                      <option value="medium">Med</option>
                      <option value="fast">Fast</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="studio-form-row-3">
                <div>
                  <label className="bf-label" htmlFor="rig-lens">Lens Focal Length</label>
                  <select
                    id="rig-lens"
                    className="bf-select"
                    value={String(scene.camera.lens?.focalLength || 35)}
                    onChange={(e) => patchLens({ focalLength: Number(e.target.value) })}
                  >
                    {LENS_PRESETS.map((l) => (
                      <option key={l.id} value={String(l.focalLength)}>
                        {l.focalLength}mm — {l.type}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="bf-label" htmlFor="rig-ap">Aperture (f-stop)</label>
                  <select
                    id="rig-ap"
                    className="bf-select"
                    value={String(scene.camera.lens?.aperture || 2.8)}
                    onChange={(e) => patchLens({ aperture: Number(e.target.value) })}
                  >
                    {[1.2, 1.4, 1.8, 2.0, 2.8, 4.0, 5.6, 8.0, 11].map((ap) => (
                      <option key={ap} value={String(ap)}>f/{ap}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="bf-label" htmlFor="rig-brand">Optics & Sensor</label>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
                    <select id="rig-brand" className="bf-select" value={scene.camera.lens?.brand || 'Zeiss'} onChange={(e) => patchLens({ brand: e.target.value })}>
                      {['Zeiss', 'Cooke', 'ARRI', 'Panavision', 'Sony', 'Leica'].map((b) => (
                        <option key={b} value={b}>{b}</option>
                      ))}
                    </select>
                    <select className="bf-select" value={scene.camera.sensor || 'Super 35'} onChange={(e) => patchCamera({ sensor: e.target.value })}>
                      {['Super 35', 'Full Frame', 'Large Format', 'IMAX 70mm', '16mm Film'].map((sn) => (
                        <option key={sn} value={sn}>{sn}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div className="studio-form-row-3">
                <div>
                  <label className="bf-label" htmlFor="rig-light">Lighting Setup</label>
                  <select id="rig-light" className="bf-select" value={scene.lighting.setup} onChange={(e) => patchLighting({ setup: e.target.value })}>
                    {LIGHTING_PRESETS.map((lp) => (
                      <option key={lp.id} value={lp.id}>{lp.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="bf-label" htmlFor="rig-grade">Color Grade</label>
                  <select id="rig-grade" className="bf-select" value={scene.lighting.colorGrade} onChange={(e) => patchLighting({ colorGrade: e.target.value })}>
                    {COLOR_GRADES.map((g) => (
                      <option key={g.id} value={g.id}>{g.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '4px' }}>
                    <span className="bf-label" style={{ margin: 0 }}>Color Temp</span>
                    <strong className="font-mono">{scene.lighting.temperature ?? 5000}K</strong>
                  </div>
                  <input
                    type="range"
                    min={2200}
                    max={8500}
                    step={100}
                    value={scene.lighting.temperature ?? 5000}
                    onChange={(e) => patchLighting({ temperature: Number(e.target.value) })}
                    style={{ width: '100%', accentColor: 'var(--accent-primary)', marginTop: '8px' }}
                  />
                </div>
              </div>

              <div className="studio-form-row">
                <div>
                  <label className="bf-label" htmlFor="rig-key">Key Light Source</label>
                  <input id="rig-key" className="bf-input" placeholder="warm window light from camera left" value={scene.lighting.keyLight} onChange={(e) => patchLighting({ keyLight: e.target.value })} />
                </div>
                <div>
                  <label className="bf-label" htmlFor="rig-fill">Fill / Rim Light</label>
                  <input id="rig-fill" className="bf-input" placeholder="cool cyan streetlight bounce" value={scene.lighting.fillLight} onChange={(e) => patchLighting({ fillLight: e.target.value })} />
                </div>
              </div>

              <div>
                <span className="bf-label">Atmosphere Effects</span>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {ATMOSPHERE_TAGS.map((tag) => {
                    const active = (scene.lighting.atmosphere || []).includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => {
                          const curr = scene.lighting.atmosphere || [];
                          patchLighting({
                            atmosphere: active ? curr.filter((t) => t !== tag) : [...curr, tag],
                          });
                        }}
                        className={`bf-pill ${active ? 'bf-pill-amber' : ''}`}
                        style={{ cursor: 'pointer' }}
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div style={{ padding: '10px 12px', borderRadius: '8px', background: 'var(--bg-primary)', border: '1px solid var(--border-subtle)', fontSize: '12px', fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                <strong style={{ color: 'var(--accent-primary)' }}>Compiled Rig (sent to AI): </strong>
                {[compiledCamera, compiledLighting].filter(Boolean).join(' · ')}
              </div>
            </div>
          </details>
        </div>
      )}

      {/* ════════════ STEP 2: IMAGE PROMPT & FRAME ════════════ */}
      {activeStep === 2 && (
        <div className="studio-split-grid">
          {/* Left: Prompt Controls + Editor */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div className="bf-panel" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {!scene.description?.trim() && !scene.setting?.trim() && !scene.action?.trim() && (
                <div className="bf-banner" style={{ padding: '8px 11px', fontSize: '12.5px' }}>
                  <span>Scene story is still empty — fill Step 1 or run Story Builder for richer prompts.</span>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setStoryBuilderState({ open: true, phase: 'setup' })}
                  >
                    Story Builder
                  </Button>
                </div>
              )}

              <SceneCastBar
                project={activeProject}
                scene={scene}
                allCharacters={characters}
                activeSceneCharIds={effectiveSceneCharIds}
                mode="image"
                onToggleProjectChar={toggleProjectCharacter}
                onToggleSceneChar={toggleSceneCharacter}
                onNavigateCharacters={() => navigate('/characters')}
              />

              {/* Active Cinema Rig summary + shortcut */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '8px',
                  padding: '8px 12px',
                  borderRadius: '8px',
                  backgroundColor: 'var(--bg-primary)',
                  border: '1px solid var(--border-subtle)',
                  fontSize: '12px',
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', color: 'var(--text-secondary)', minWidth: 0 }}>
                  <SlidersHorizontal size={13} style={{ color: 'var(--accent-primary)', flexShrink: 0 }} />
                  <span className="font-mono" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {scene.camera.shotType} · {scene.camera.lens?.focalLength || 35}mm f/{scene.camera.lens?.aperture || 2.8} · {scene.lighting.setup.replace(/_/g, ' ')} {scene.lighting.temperature ?? 5000}K
                  </span>
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setRigOpen(true);
                    setActiveStep(1);
                  }}
                  style={{ padding: '3px 8px', fontSize: '11.5px', color: 'var(--accent-primary)' }}
                >
                  Edit Rig
                </Button>
              </div>

              <div className="studio-form-row">
                <div>
                  <label className="bf-label" htmlFor="im-style">Visual Style (Persists across scenes)</label>
                  <select
                    id="im-style"
                    className="bf-select"
                    value={styleId}
                    onChange={(e) => patchPromptSettings({ styleId: e.target.value })}
                  >
                    {STYLE_PRESETS.map((s) => (
                      <option key={s.id} value={s.id}>{s.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="bf-label" htmlFor="im-mood">Atmosphere Mood</label>
                  <select
                    id="im-mood"
                    className="bf-select"
                    value={moodId}
                    onChange={(e) => patchPromptSettings({ moodId: e.target.value })}
                  >
                    {MOODS.map((m) => (
                      <option key={m.id} value={m.id}>{m.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <span className="bf-label">Modifiers</span>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {allModifierChips.map((mod) => {
                    const active = selectedModifiers.includes(mod);
                    return (
                      <button
                        key={mod}
                        type="button"
                        onClick={() =>
                          patchPromptSettings({
                            selectedModifiers: active
                              ? selectedModifiers.filter((m) => m !== mod)
                              : [...selectedModifiers, mod],
                          })
                        }
                        className={`bf-pill ${active ? 'bf-pill-amber' : ''}`}
                        style={{ cursor: 'pointer' }}
                      >
                        {mod}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <span className="bf-label">Negative Prompt Modules</span>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {Object.keys(NEGATIVE_PROMPT_MODULES).map((modKey) => {
                    const active = activeNegModules.includes(modKey);
                    return (
                      <button
                        key={modKey}
                        type="button"
                        onClick={() =>
                          patchPromptSettings({
                            activeNegModules: active
                              ? activeNegModules.filter((k) => k !== modKey)
                              : [...activeNegModules, modKey],
                          })
                        }
                        className={`bf-pill ${active ? 'bf-pill-red' : ''}`}
                        style={{ cursor: 'pointer' }}
                      >
                        no {modKey.replace(/_/g, ' ')}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                <Button
                  variant="primary"
                  size="sm"
                  icon={isGeneratingImage ? <RefreshCw size={13} /> : <Sparkles size={13} />}
                  onClick={handleGenerateImagePrompt}
                  disabled={isGeneratingImage || Boolean(imgBatchProgress)}
                >
                  {isGeneratingImage ? 'Generating…' : 'Generate Image Prompt'}
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    const assembled = buildLocalAssembledPrompt();
                    patchScene({
                      imagePrompt: {
                        id: scene.imagePrompt?.id || `imgp_${Date.now()}`,
                        sceneId: scene.id,
                        characterSnippet: formatCharacterSnippets(effectiveSceneChars),
                        settingDescription: scene.setting,
                        actionDescription: scene.action,
                        cameraAngle: compiledCamera,
                        lightingSetup: compiledLighting,
                        mood: scene.mood,
                        artStyle: styleId,
                        modifiers: selectedModifiers,
                        negativePrompt: getNegativeString(),
                        assembledPrompt: assembled,
                        aiEnhancedPrompt: null,
                        targetGenerator: 'gemini',
                        usedCharacterIds: [...effectiveSceneCharIds],
                        inputSignature: currentImageSig,
                        createdAt: new Date(),
                      },
                    });
                    toast.success('Assembled locally (0 API tokens).');
                  }}
                >
                  Assemble Free
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  icon={<Wand2 size={13} />}
                  onClick={handleEnhanceImagePrompt}
                  disabled={isEnhancingImage || !imagePromptValue}
                  style={{ border: '1px solid var(--border-default)' }}
                >
                  {isEnhancingImage ? 'Enhancing…' : 'Enhance'}
                </Button>
                {imgBatchProgress ? (
                  <Button
                    variant="danger"
                    size="sm"
                    icon={<Square size={12} />}
                    onClick={() => { cancelImgBatchRef.current = true; }}
                  >
                    Cancel ({imgBatchProgress.done}/{imgBatchProgress.total})
                  </Button>
                ) : (
                  <Button variant="ghost" size="sm" onClick={handleBatchImagePrompts} style={{ border: '1px solid var(--border-default)' }}>
                    Batch Missing
                  </Button>
                )}
                {anySceneHasImagePrompt && (
                  <Button
                    variant="ghost"
                    size="sm"
                    icon={<Layers size={13} />}
                    onClick={() => setStoryBuilderState({ open: true, phase: 'deck' })}
                    style={{ border: '1px solid var(--border-default)', color: 'var(--accent-primary)' }}
                  >
                    Quick Copy Deck
                  </Button>
                )}
              </div>

              {imagePromptStaleReason && (
                <div className="bf-banner bf-banner-warn" style={{ padding: '8px 11px', fontSize: '12.5px' }}>
                  <span>{imagePromptStaleReason}</span>
                  <Button
                    variant="primary"
                    size="sm"
                    icon={isGeneratingImage ? <RefreshCw size={12} /> : <Sparkles size={12} />}
                    onClick={handleGenerateImagePrompt}
                    disabled={isGeneratingImage || Boolean(imgBatchProgress)}
                  >
                    Regenerate Now
                  </Button>
                </div>
              )}

              <div>
                <label className="bf-label" htmlFor="im-prompt">
                  Master Image Prompt (editable)
                </label>
                <textarea
                  id="im-prompt"
                  className="bf-prompt-box"
                  rows={6}
                  placeholder="Click Generate Image Prompt (AI) or Assemble Free (instant template)…"
                  value={imagePromptValue}
                  onChange={(e) => {
                    const val = e.target.value;
                    patchScene({
                      imagePrompt: {
                        ...(scene.imagePrompt || {
                          id: `imgp_${Date.now()}`,
                          sceneId: scene.id,
                          characterSnippet: '',
                          settingDescription: scene.setting,
                          actionDescription: scene.action,
                          cameraAngle: compiledCamera,
                          lightingSetup: compiledLighting,
                          mood: scene.mood,
                          artStyle: styleId,
                          modifiers: selectedModifiers,
                          negativePrompt: getNegativeString(),
                          aiEnhancedPrompt: null,
                          targetGenerator: 'gemini',
                          createdAt: new Date(),
                        }),
                        assembledPrompt: val,
                      },
                    });
                  }}
                />
              </div>

              {/* Negative Prompt Preview / Editor */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <label className="bf-label" htmlFor="im-neg" style={{ margin: 0 }}>
                    Negative Prompt (synced from modules above)
                  </label>
                  <CopyButton
                    text={scene.imagePrompt?.negativePrompt ?? getNegativeString()}
                    label="Negative prompt"
                    size="sm"
                  />
                </div>
                <textarea
                  id="im-neg"
                  className="bf-prompt-box"
                  rows={2}
                  style={{ fontSize: '11.5px', minHeight: '52px' }}
                  value={scene.imagePrompt?.negativePrompt ?? getNegativeString()}
                  onChange={(e) => {
                    const val = e.target.value;
                    patchScene({
                      imagePrompt: {
                        ...(scene.imagePrompt || {
                          id: `imgp_${Date.now()}`,
                          sceneId: scene.id,
                          characterSnippet: formatCharacterSnippets(effectiveSceneChars),
                          settingDescription: scene.setting,
                          actionDescription: scene.action,
                          cameraAngle: compiledCamera,
                          lightingSetup: compiledLighting,
                          mood: scene.mood,
                          artStyle: styleId,
                          modifiers: selectedModifiers,
                          assembledPrompt: '',
                          aiEnhancedPrompt: null,
                          targetGenerator: 'gemini',
                          createdAt: new Date(),
                        }),
                        negativePrompt: val,
                      },
                    });
                  }}
                />
              </div>

              {/* Tweak with AI */}
              <div style={{ display: 'flex', gap: '8px' }}>
                <input
                  className="bf-input"
                  placeholder="Tweak with AI (e.g. warmer lighting, wider shot, add rain)…"
                  value={imageTweak}
                  onChange={(e) => setImageTweak(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') handleTweakImagePrompt(); }}
                />
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={handleTweakImagePrompt}
                  disabled={!imagePromptValue || !imageTweak.trim() || isTweakingImage}
                >
                  {isTweakingImage ? '…' : 'Tweak'}
                </Button>
              </div>

              <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: '10px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <span className="bf-label" style={{ margin: 0 }}>
                  1. Copy prompt & open your free image generator:
                </span>
                <ExternalLaunchBar promptText={imagePromptValue} mode="image" />
                {sceneCastRefImages.length > 0 ? (
                  <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px' }}>
                    {sceneCastRefImages.map((item) => (
                      <Button
                        key={item.id}
                        variant="secondary"
                        size="sm"
                        onClick={() => handleCopyRefImage(item.src, item.label)}
                        title={`Copy ${item.label} reference image (PNG) to clipboard`}
                      >
                        <img
                          src={item.src}
                          alt={item.label}
                          style={{
                            width: '16px',
                            height: '16px',
                            borderRadius: '4px',
                            objectFit: 'cover',
                            display: 'block',
                            flexShrink: 0,
                          }}
                        />
                        <span>Copy {item.label} Ref</span>
                        <Copy size={12} />
                      </Button>
                    ))}
                  </div>
                ) : (
                  <span style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                    Tip: assign a cast character with a reference photo above to 1-click copy their image here.
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Right: Side-by-side Frame Dropzone + Video Last-Frame Handoff */}
          <div className="bf-panel" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <SceneFrameDropzone
              imageUrl={scene.generatedImageUrl}
              aspectRatio={activeProject.aspectRatio || '9:16'}
              label={`2. Paste Scene ${scene.sceneNumber} Frame`}
              onImageChange={(url) => patchScene({ generatedImageUrl: url }, true)}
            />

            {prevScene && (
              <div
                style={{
                  borderTop: '1px solid var(--border-subtle)',
                  paddingTop: '12px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                  <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-primary)', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <Video size={13} style={{ color: 'var(--accent-primary)' }} />
                    Continue from Scene {prevScene.sceneNumber} Video
                  </span>
                  {prevSceneVideo && (
                    <span className="bf-pill bf-pill-green font-mono" style={{ fontSize: '10.5px' }}>
                      {prevSceneVideo.duration.toFixed(1)}s clip
                    </span>
                  )}
                </div>

                <input
                  ref={prevVideoUploadRef}
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime,video/*"
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleUploadPrevVideoAndExtract(f);
                    e.target.value = '';
                  }}
                />

                {prevSceneVideo ? (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    <Button
                      variant="primary"
                      size="sm"
                      icon={isExtractingFrame ? <RefreshCw size={12} /> : <Sparkles size={12} />}
                      disabled={isExtractingFrame}
                      onClick={() =>
                        handleAutoExtractToScene(
                          prevSceneVideo.blob,
                          prevScene.sceneNumber,
                          scene.id,
                          scene.sceneNumber
                        )
                      }
                    >
                      Auto Best Final Frame
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={isExtractingFrame}
                      onClick={() =>
                        setFramePickerState({
                          open: true,
                          sourceSceneNum: prevScene.sceneNumber,
                          targetSceneId: scene.id,
                          targetSceneNum: scene.sceneNumber,
                          blob: prevSceneVideo.blob,
                        })
                      }
                    >
                      Pick Exact Frame…
                    </Button>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <span style={{ fontSize: '11.5px', color: 'var(--text-muted)', lineHeight: 1.45 }}>
                      Already generated Scene {prevScene.sceneNumber}’s video? Upload it to auto-grab its sharpest final frame as Scene {scene.sceneNumber}’s starting frame.
                    </span>
                    <Button
                      variant="secondary"
                      size="sm"
                      icon={<Upload size={12} />}
                      disabled={isExtractingFrame}
                      onClick={() => prevVideoUploadRef.current?.click()}
                      style={{ alignSelf: 'flex-start' }}
                    >
                      Upload Scene {prevScene.sceneNumber} Video → Auto Last Frame
                    </Button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ════════════ STEP 3: SCRIPT & VOICE ════════════ */}
      {activeStep === 3 && (
        <Step3ScriptVoice
          project={activeProject}
          scene={scene}
          sceneIndex={safeIndex}
          projectChars={projectChars}
          sceneChars={effectiveSceneChars}
          onJumpToStep={(step) => setActiveStep(step)}
          updateScene={updateScene}
        />
      )}

      {/* ════════════ STEP 4: VIDEO MOTION ════════════ */}
      {activeStep === 4 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              <Button
                variant="primary"
                size="sm"
                icon={isGeneratingVideo ? <RefreshCw size={13} /> : <Sparkles size={13} />}
                onClick={handleGenerateVideoPrompts}
                disabled={isGeneratingVideo || Boolean(vidBatchProgress)}
              >
                {isGeneratingVideo ? 'Generating…' : 'Generate Video Prompts'}
              </Button>
              {vidBatchProgress ? (
                <Button
                  variant="danger"
                  size="sm"
                  icon={<Square size={12} />}
                  onClick={() => { cancelVidBatchRef.current = true; }}
                >
                  Cancel ({vidBatchProgress.done}/{vidBatchProgress.total})
                </Button>
              ) : (
                <Button variant="secondary" size="sm" onClick={handleBatchVideoPrompts} disabled={isGeneratingVideo}>
                  Batch Missing Scenes
                </Button>
              )}
            </div>
            <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
              {scene.generatedImageUrl ? 'Animating from pasted frame + Cinema Rig' : 'Paste a frame in Step 2 for tighter motion accuracy'}
            </span>
          </div>

          <SceneCastBar
            project={activeProject}
            scene={scene}
            allCharacters={characters}
            activeSceneCharIds={effectiveSceneCharIds}
            mode="video"
            onToggleProjectChar={toggleProjectCharacter}
            onToggleSceneChar={toggleSceneCharacter}
            onNavigateCharacters={() => navigate('/characters')}
          />

          {videoCastOutdated && (
            <div className="bf-banner bf-banner-warn" style={{ padding: '8px 11px', fontSize: '12.5px' }}>
              <span>Cast changed since these video prompts were generated.</span>
              <Button
                variant="primary"
                size="sm"
                icon={isGeneratingVideo ? <RefreshCw size={12} /> : <Sparkles size={12} />}
                onClick={handleGenerateVideoPrompts}
                disabled={isGeneratingVideo || Boolean(vidBatchProgress)}
              >
                Regenerate Video Prompts
              </Button>
            </div>
          )}

          <div className="bf-panel studio-split-grid">
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div className="studio-form-row-3">
                <div>
                  <label className="bf-label" htmlFor="vm-shot">Shot</label>
                  <select id="vm-shot" className="bf-select" value={scene.camera.shotType} onChange={(e) => patchCamera({ shotType: e.target.value })}>
                    {SHOT_TYPES.map((s) => (
                      <option key={s.id} value={s.abbr || s.id}>{s.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="bf-label" htmlFor="vm-mov">Camera Motion</label>
                  <select id="vm-mov" className="bf-select" value={scene.camera.movement} onChange={(e) => patchCamera({ movement: e.target.value })}>
                    {CAMERA_MOVEMENTS.map((m) => (
                      <option key={m.id} value={m.id}>{m.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="bf-label" htmlFor="vm-spd">Speed</label>
                  <select id="vm-spd" className="bf-select" value={scene.camera.movementSpeed} onChange={(e) => patchCamera({ movementSpeed: e.target.value as any })}>
                    <option value="slow">Slow</option>
                    <option value="medium">Medium</option>
                    <option value="fast">Fast</option>
                  </select>
                </div>
              </div>

              <div className="studio-form-row-3">
                {(['seconds_0_3', 'seconds_3_7', 'seconds_7_10'] as const).map((slot, i) => (
                  <div key={slot}>
                    <label className="bf-label">{i === 0 ? '0–3s Onset' : i === 1 ? '3–7s Action' : '7–10s Settle'}</label>
                    <textarea
                      className="bf-textarea"
                      rows={2}
                      style={{ fontSize: '12px', minHeight: '58px' }}
                      value={scene.videoPrompt?.motionBreakdown?.[slot] || ''}
                      onChange={(e) => {
                        const base = scene.videoPrompt || {
                          id: `vidp_${Date.now()}`,
                          sceneId: scene.id,
                          veoPrompt: '',
                          runwayPrompt: '',
                          klingPrompt: '',
                          wanLtxPrompt: '',
                          generalPrompt: '',
                          motionBreakdown: { seconds_0_3: '', seconds_3_7: '', seconds_7_10: '' },
                          camera: { type: scene.camera.shotType, movement: scene.camera.movement, speed: scene.camera.movementSpeed },
                          continuityNote: '',
                          createdAt: new Date(),
                        };
                        patchScene({
                          videoPrompt: {
                            ...base,
                            motionBreakdown: { ...base.motionBreakdown, [slot]: e.target.value },
                          },
                        });
                      }}
                    />
                  </div>
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              {scene.generatedImageUrl ? (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                  <button
                    type="button"
                    onClick={() => setVideoFramePreviewOpen(true)}
                    title="Click to preview full frame"
                    style={{
                      padding: 0,
                      border: '1px solid var(--border-default)',
                      borderRadius: '8px',
                      overflow: 'hidden',
                      background: 'none',
                      cursor: 'zoom-in',
                    }}
                  >
                    <img
                      src={scene.generatedImageUrl}
                      alt={`Start frame scene ${scene.sceneNumber}`}
                      style={{
                        width: isVertical ? '100px' : '160px',
                        aspectRatio: ratioCss,
                        objectFit: 'cover',
                        display: 'block',
                      }}
                    />
                  </button>
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={<Copy size={11} />}
                    onClick={() =>
                      handleCopyRefImage(
                        scene.generatedImageUrl!,
                        `Scene ${scene.sceneNumber} frame`
                      )
                    }
                    style={{ padding: '4px 8px', fontSize: '11px', width: '100%' }}
                  >
                    Copy Frame
                  </Button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setActiveStep(2)}
                  style={{
                    width: '104px',
                    height: '124px',
                    borderRadius: '8px',
                    border: '1px dashed var(--border-accent)',
                    backgroundColor: 'var(--bg-primary)',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '4px',
                    fontSize: '11px',
                    color: 'var(--accent-primary)',
                    textAlign: 'center',
                    padding: '8px',
                    cursor: 'pointer',
                    flexShrink: 0,
                  }}
                >
                  <span style={{ fontWeight: 600 }}>No frame yet</span>
                  <span style={{ color: 'var(--text-muted)' }}>Paste in Step 2 →</span>
                </button>
              )}
              <div style={{ flex: 1 }}>
                <label className="bf-label" htmlFor="vm-cont">
                  Continuity Handoff <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>(Internal note — don’t paste into generator)</span>
                </label>
                <textarea
                  id="vm-cont"
                  className="bf-textarea"
                  rows={3}
                  placeholder="How this clip transitions cleanly into the next scene…"
                  value={scene.videoPrompt?.continuityNote || ''}
                  onChange={(e) => patchVideoField('continuityNote', e.target.value)}
                />
                {prevScene && prevSceneVideo && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '8px' }}>
                    <Button
                      variant="secondary"
                      size="sm"
                      icon={<Sparkles size={11} />}
                      disabled={isExtractingFrame}
                      onClick={() =>
                        handleAutoExtractToScene(
                          prevSceneVideo.blob,
                          prevScene.sceneNumber,
                          scene.id,
                          scene.sceneNumber
                        )
                      }
                      style={{ fontSize: '11px', padding: '4px 8px' }}
                    >
                      Auto from S{prevScene.sceneNumber}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setFramePickerState({
                          open: true,
                          sourceSceneNum: prevScene.sceneNumber,
                          targetSceneId: scene.id,
                          targetSceneNum: scene.sceneNumber,
                          blob: prevSceneVideo.blob,
                        })
                      }
                      style={{ fontSize: '11px', padding: '4px 8px', border: '1px solid var(--border-default)' }}
                    >
                      Pick Frame
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Scene Generated Video Clip Upload & Next-Scene Last-Frame Handoff */}
          <div className="bf-panel" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <Video size={15} style={{ color: 'var(--accent-primary)' }} />
                <strong style={{ fontSize: '13.5px' }}>
                  Scene {scene.sceneNumber} Generated Video Clip
                </strong>
                {currentSceneVideo && (
                  <span className="bf-pill bf-pill-green font-mono">
                    {currentSceneVideo.duration.toFixed(1)}s · {currentSceneVideo.filename}
                  </span>
                )}
              </div>
              <div style={{ display: 'flex', gap: '6px' }}>
                <input
                  ref={currVideoUploadRef}
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime,video/*"
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleUploadCurrentVideo(f);
                    e.target.value = '';
                  }}
                />
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Upload size={12} />}
                  onClick={() => currVideoUploadRef.current?.click()}
                >
                  {currentSceneVideo ? 'Replace Video' : 'Upload Clip'}
                </Button>
                {currentSceneVideo && (
                  <Button
                    variant="ghost"
                    size="sm"
                    icon={<Trash2 size={12} />}
                    onClick={handleDeleteCurrentVideo}
                    style={{ color: 'var(--accent-danger)' }}
                    aria-label="Remove uploaded video"
                  />
                )}
              </div>
            </div>

            {currentSceneVideo && currentSceneVideoUrl ? (
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '14px' }}>
                <video
                  src={currentSceneVideoUrl}
                  controls
                  playsInline
                  style={{
                    maxHeight: '180px',
                    maxWidth: '300px',
                    borderRadius: '8px',
                    border: '1px solid var(--border-default)',
                    background: '#07070a',
                  }}
                />
                {nextScene ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', flex: 1, minWidth: '220px' }}>
                    <span style={{ fontSize: '12.5px', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                      Send this clip’s final frame straight into <strong>Scene {nextScene.sceneNumber} ({nextScene.title})</strong> as its starting frame for seamless continuity.
                    </span>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                      <Button
                        variant="primary"
                        size="sm"
                        icon={isExtractingFrame ? <RefreshCw size={12} /> : <Sparkles size={12} />}
                        disabled={isExtractingFrame}
                        onClick={() =>
                          handleAutoExtractToScene(
                            currentSceneVideo.blob,
                            scene.sceneNumber,
                            nextScene.id,
                            nextScene.sceneNumber
                          )
                        }
                      >
                        Auto-Send Best Last Frame → Scene {nextScene.sceneNumber}
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={isExtractingFrame}
                        onClick={() =>
                          setFramePickerState({
                            open: true,
                            sourceSceneNum: scene.sceneNumber,
                            targetSceneId: nextScene.id,
                            targetSceneNum: nextScene.sceneNumber,
                            blob: currentSceneVideo.blob,
                          })
                        }
                      >
                        Pick Frame → Scene {nextScene.sceneNumber}
                      </Button>
                    </div>
                  </div>
                ) : (
                  <span style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>
                    Final scene clip saved — preview the full sequence inside Animatic!
                  </span>
                )}
              </div>
            ) : (
              <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                Upload the MP4/WebM clip you generated for Scene {scene.sceneNumber} to preview it in Animatic and automatically grab its sharpest final frame for {nextScene ? `Scene ${nextScene.sceneNumber}` : 'archiving'}.
              </span>
            )}
          </div>

          {/* Model Output Cards */}
          <div className="video-cards-grid">
            {(
              [
                { key: 'veoPrompt', label: 'Google Veo 3', hint: 'Best for Gemini & Flow' },
                { key: 'klingPrompt', label: 'Kling 2.x', hint: 'Physics & realism' },
                { key: 'wanLtxPrompt', label: 'Wan 2.2 / LTX-2.5', hint: 'Open-source video' },
                { key: 'runwayPrompt', label: 'Runway Gen-3', hint: 'Camera control' },
                { key: 'generalPrompt', label: 'Universal Prompt', hint: 'Fallback for other tools' },
              ] as const
            ).map(({ key, label, hint }) => {
              const val = scene.videoPrompt?.[key] || '';
              return (
                <div key={key} className="bf-panel" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                      <strong style={{ fontSize: '13.5px' }}>{label}</strong>
                      <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{hint}</span>
                    </div>
                    <span className="bf-pill font-mono">{activeProject.aspectRatio || '9:16'}</span>
                  </div>
                  <textarea
                    className="bf-prompt-box"
                    rows={4}
                    value={val}
                    placeholder={`Generate or write a ${label} motion prompt…`}
                    onChange={(e) => patchVideoField(key, e.target.value)}
                  />
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <input
                      className="bf-input"
                      style={{ fontSize: '12px', padding: '6px 10px' }}
                      placeholder="Tweak motion…"
                      value={videoTweaks[key] || ''}
                      onChange={(e) => setVideoTweaks((prev) => ({ ...prev, [key]: e.target.value }))}
                      onKeyDown={(e) => { if (e.key === 'Enter') handleTweakVideo(key); }}
                    />
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={!val || !videoTweaks[key]?.trim() || tweakingVideoKey === key}
                      onClick={() => handleTweakVideo(key)}
                    >
                      {tweakingVideoKey === key ? '…' : 'Tweak'}
                    </Button>
                  </div>
                  <ExternalLaunchBar promptText={val} mode="video" compact />
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Persistent Bottom Stepper */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          paddingTop: '14px',
          borderTop: '1px solid var(--border-subtle)',
          marginTop: '6px',
        }}
      >
        <Button
          variant="secondary"
          size="sm"
          icon={<ArrowLeft size={14} />}
          disabled={activeStep === 1 && safeIndex === 0}
          onClick={goPrevStep}
        >
          {activeStep === 1 ? `Scene ${safeIndex}` : `Back: ${STEP_LABELS[activeStep - 2].short}`}
        </Button>

        <Button
          variant="primary"
          size="sm"
          onClick={goNextStep}
        >
          <span>
            {activeStep < 4
              ? `Next: ${STEP_LABELS[activeStep].short}`
              : safeIndex < scenes.length - 1
              ? `Next Scene (${safeIndex + 2})`
              : 'Finish & Export'}
          </span>
          <ArrowRight size={14} />
        </Button>
      </div>

      {/* Modals */}
      <AnimaticModal
        isOpen={animaticOpen}
        onClose={() => setAnimaticOpen(false)}
        project={activeProject}
        startIndex={safeIndex}
      />

      <ProjectSettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        project={activeProject}
        characters={characters}
        onSave={async (updates) => {
          await updateProject(activeProject.id, updates, { immediate: true });
        }}
      />

      <Modal
        isOpen={videoFramePreviewOpen}
        onClose={() => setVideoFramePreviewOpen(false)}
        title={`Scene ${scene.sceneNumber} Starting Frame`}
        size="lg"
      >
        {scene.generatedImageUrl && (
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <img
              src={scene.generatedImageUrl}
              alt={`Scene ${scene.sceneNumber}`}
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

      <VideoFramePickerModal
        isOpen={framePickerState.open}
        onClose={() => setFramePickerState((prev) => ({ ...prev, open: false }))}
        sourceSceneNumber={framePickerState.sourceSceneNum}
        targetSceneNumber={framePickerState.targetSceneNum}
        videoBlob={framePickerState.blob}
        onSelectFrame={async (dataUrl, time) => {
          await updateScene(
            activeProject.id,
            framePickerState.targetSceneId,
            { generatedImageUrl: dataUrl },
            { immediate: true }
          );
          toast.success(
            `Set Scene ${framePickerState.targetSceneNum} frame from Scene ${framePickerState.sourceSceneNum} (${time.toFixed(2)}s).`
          );
        }}
      />

      <StoryBuilderModal
        isOpen={storyBuilderState.open}
        initialPhase={storyBuilderState.phase}
        project={activeProject}
        allCharacters={characters}
        onClose={() => setStoryBuilderState((prev) => ({ ...prev, open: false }))}
        onUpdateProject={updateProject}
        onUpdateScene={updateScene}
        onOpenScene={(idx, step) => {
          setActiveSceneIndex(idx);
          setActiveStep(step);
        }}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteSceneTarget)}
        title="Delete Scene"
        message={`Delete Scene ${deleteSceneTarget?.sceneNumber}: "${deleteSceneTarget?.title || ''}"? Remaining scenes will be renumbered.`}
        confirmLabel="Delete Scene"
        onCancel={() => setDeleteSceneTarget(null)}
        onConfirm={async () => {
          if (deleteSceneTarget) {
            await deleteScene(activeProject.id, deleteSceneTarget.id);
            setActiveSceneIndex(Math.max(0, safeIndex - 1));
            toast.success('Scene deleted.');
          }
          setDeleteSceneTarget(null);
        }}
      />
    </div>
  );
};

export default SceneStudioPage;
