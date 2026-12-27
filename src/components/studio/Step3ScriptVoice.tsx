import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Pause,
  Play,
  RefreshCw,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { toast } from 'sonner';
import { Project } from '../../types/project';
import { Scene } from '../../types/scene';
import { NarrationStyle } from '../../types/script';
import { Character } from '../../types/character';
import { aiClient } from '../../api/client';
import {
  formatCharacterSnippets,
  resolveSceneCharacters,
} from '../../utils/promptAssembler';
import { Button } from '../common/Button';
import { CopyButton } from '../common/CopyButton';
import { Modal } from '../common/Modal';

interface Step3ScriptVoiceProps {
  project: Project;
  scene: Scene;
  sceneIndex: number;
  projectChars: Character[];
  sceneChars: Character[];
  onJumpToStep?: (step: 1 | 2 | 3 | 4) => void;
  updateScene: (
    projectId: string,
    sceneId: string,
    updates: Partial<Scene>,
    options?: { immediate?: boolean }
  ) => Promise<void>;
}

const GRADIO_VOICE_MAP: Record<string, string> = {
  af_heart: '🇺🇸 🚺 Heart ❤️',
  af_bella: '🇺🇸 🚺 Bella 🔥',
  af_nicole: '🇺🇸 🚺 Nicole 🎧',
  af_aoede: '🇺🇸 🚺 Aoede',
  af_kore: '🇺🇸 🚺 Kore',
  af_sarah: '🇺🇸 🚺 Sarah',
  af_nova: '🇺🇸 🚺 Nova',
  af_sky: '🇺🇸 🚺 Sky',
  af_alloy: '🇺🇸 🚺 Alloy',
  af_jessica: '🇺🇸 🚺 Jessica',
  af_river: '🇺🇸 🚺 River',
  am_michael: '🇺🇸 🚹 Michael',
  am_fenrir: '🇺🇸 🚹 Fenrir',
  am_puck: '🇺🇸 🚹 Puck',
  am_echo: '🇺🇸 🚹 Echo',
  am_eric: '🇺🇸 🚹 Eric',
  am_liam: '🇺🇸 🚹 Liam',
  am_onyx: '🇺🇸 🚹 Onyx',
  am_adam: '🇺🇸 🚹 Adam',
  bf_emma: '🇬🇧 🚺 Emma',
  bf_isabella: '🇬🇧 🚺 Isabella',
  bf_alice: '🇬🇧 🚺 Alice',
  bf_lily: '🇬🇧 🚺 Lily',
  bm_george: '🇬🇧 🚹 George',
  bm_fable: '🇬🇧 🚹 Fable',
  bm_lewis: '🇬🇧 🚹 Lewis',
  bm_daniel: '🇬🇧 🚹 Daniel',
  pf_dora: '🇧🇷 🚺 Dora',
  pm_alex: '🇧🇷 🚹 Alex',
  pm_santa: '🇧🇷 🚹 Santa',
  it_sara: '🇮🇹 🚺 Sara',
  it_nicola: '🇮🇹 🚹 Nicola',
};

function mapToGradioVoice(voiceKey: string): string {
  if (GRADIO_VOICE_MAP[voiceKey]) return GRADIO_VOICE_MAP[voiceKey];
  const clean = voiceKey.toLowerCase().replace(/[^a-z0-9_]/g, '');
  if (GRADIO_VOICE_MAP[clean]) return GRADIO_VOICE_MAP[clean];
  return '🇺🇸 🚺 Heart ❤️';
}

async function fetchGradioAudio(
  gradioBase: string,
  text: string,
  mappedVoice: string,
  rate: number,
  format: 'WAV' | 'MP3'
): Promise<string> {
  const sessionHash = Math.random().toString(36).substring(2, 13);
  let joinUrl = `${gradioBase}/gradio_api/queue/join`;
  let dataUrl = `${gradioBase}/gradio_api/queue/data?session_hash=${sessionHash}`;
  let filePrefix = `${gradioBase}/gradio_api/file=`;

  let response = await fetch(joinUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      data: [text, mappedVoice, rate, format],
      event_data: null,
      fn_index: 0,
      trigger_id: 9,
      session_hash: sessionHash,
    }),
  });

  if (response.status === 404) {
    joinUrl = `${gradioBase}/queue/join`;
    dataUrl = `${gradioBase}/queue/data?session_hash=${sessionHash}`;
    filePrefix = `${gradioBase}/file=`;
    response = await fetch(joinUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        data: [text, mappedVoice, rate, format],
        event_data: null,
        fn_index: 0,
        trigger_id: 9,
        session_hash: sessionHash,
      }),
    });
  }

  if (response.status === 404) {
    const directRes = await fetch(`${gradioBase}/api/predict`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data: [text, mappedVoice, rate, format], api_name: '/generate_first' }),
    });
    if (!directRes.ok) throw new Error(`Gradio predict failed: HTTP ${directRes.status}`);
    const result = await directRes.json();
    const fileData = result.data?.[0];
    const filePath = typeof fileData === 'string' ? fileData : fileData?.name || fileData?.path;
    if (!filePath) throw new Error('Gradio returned no audio file path.');
    return `${gradioBase}/file=${encodeURIComponent(filePath)}`;
  }

  if (!response.ok) throw new Error(`Failed to join Gradio queue: HTTP ${response.status}`);
  await response.json();

  return new Promise((resolve, reject) => {
    const es = new EventSource(dataUrl);
    const timeout = setTimeout(() => {
      es.close();
      reject(new Error('Gradio TTS timed out (30s).'));
    }, 30000);

    es.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.msg === 'process_completed') {
          clearTimeout(timeout);
          es.close();
          const fileData = data.output?.data?.[0];
          const filePath = typeof fileData === 'string' ? fileData : fileData?.name || fileData?.path;
          if (data.success && filePath) {
            resolve(`${filePrefix}${encodeURIComponent(filePath)}`);
          } else {
            reject(new Error(data.output?.error || 'Gradio audio synthesis failed.'));
          }
        } else if (data.msg === 'process_failed') {
          clearTimeout(timeout);
          es.close();
          reject(new Error('Gradio process failed.'));
        }
      } catch {
        // ignore heartbeat lines
      }
    };

    es.onerror = () => {
      clearTimeout(timeout);
      es.close();
      reject(new Error('Gradio event stream closed unexpectedly.'));
    };
  });
}

export const Step3ScriptVoice: React.FC<Step3ScriptVoiceProps> = ({
  project,
  scene,
  sceneIndex,
  projectChars,
  sceneChars,
  onJumpToStep,
  updateScene,
}) => {
  const [isGenerating, setIsGenerating] = useState(false);
  const [batchProgress, setBatchProgress] = useState<{ done: number; total: number } | null>(null);
  const cancelBatchRef = useRef(false);
  const [showCompileModal, setShowCompileModal] = useState(false);
  const [tweakQuery, setTweakQuery] = useState('');
  const [isTweaking, setIsTweaking] = useState(false);

  // Browser TTS + Fixed Table Read ref
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceName, setSelectedVoiceName] = useState('');
  const [speechRate, setSpeechRate] = useState(1.0);
  const [isPlayingTTS, setIsPlayingTTS] = useState(false);
  const [isPausedTTS, setIsPausedTTS] = useState(false);
  const [isPlayingFullScript, setIsPlayingFullScript] = useState(false);
  const isPlayingFullRef = useRef(false);
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);

  // Voiceover Studio tab ('web' default — simple/free first!)
  const [voiceTab, setVoiceTab] = useState<'web' | 'browser' | 'kokoro'>('web');
  const [webCopyScope, setWebCopyScope] = useState<'scene' | 'all'>('scene');

  // Local Kokoro TTS status & config
  type KokoroStatus = 'unknown' | 'checking' | 'running' | 'stopped' | 'starting' | 'not_installed';
  const [kokoroStatus, setKokoroStatus] = useState<KokoroStatus>('unknown');
  const [kokoroMessage, setKokoroMessage] = useState<string | null>(null);
  const [kokoroUrl, setKokoroUrl] = useState(
    () =>
      (typeof localStorage !== 'undefined' && localStorage.getItem('kokoro_url')) ||
      'http://localhost:8880/v1/audio/speech'
  );
  const [kokoroVoice, setKokoroVoice] = useState(
    () => (typeof localStorage !== 'undefined' && localStorage.getItem('kokoro_voice')) || 'af_bella'
  );
  const [kokoroFormat, setKokoroFormat] = useState<'WAV' | 'MP3'>(
    () => ((typeof localStorage !== 'undefined' && localStorage.getItem('kokoro_format')) as 'WAV' | 'MP3') || 'WAV'
  );
  const [sceneAudioUrls, setSceneAudioUrls] = useState<Record<number, string>>({});

  useEffect(() => {
    try {
      localStorage.setItem('kokoro_url', kokoroUrl);
      localStorage.setItem('kokoro_voice', kokoroVoice);
      localStorage.setItem('kokoro_format', kokoroFormat);
    } catch {
      // ignore storage quota
    }
  }, [kokoroUrl, kokoroVoice, kokoroFormat]);

  const checkKokoroStatus = async (silent = false) => {
    setKokoroStatus('checking');
    setKokoroMessage(null);
    try {
      const res = await fetch('/api/tts/kokoro/status');
      if (res.ok) {
        const data = await res.json();
        if (data.status === 'running') {
          setKokoroStatus('running');
          if (data.url) setKokoroUrl(data.url);
          if (!silent) toast.success(`Kokoro is running (${data.engine}).`);
          return data.status as KokoroStatus;
        }
        if (data.status === 'stopped') {
          setKokoroStatus('stopped');
          setKokoroMessage('Kokoro appears installed via Pinokio. Click Start Kokoro to launch it.');
          return 'stopped' as KokoroStatus;
        }
        setKokoroStatus('not_installed');
        setKokoroMessage('Kokoro TTS isn’t installed yet. Install it first, then click Re-check.');
        return 'not_installed' as KokoroStatus;
      }
      throw new Error('Launcher unavailable');
    } catch {
      // Fallback when running as a deployed static build without Vite dev server
      try {
        const probe = await fetch(kokoroUrl.replace('/v1/audio/speech', '/v1/models'));
        if (probe.ok) {
          setKokoroStatus('running');
          return 'running' as KokoroStatus;
        }
      } catch {
        // ignore offline probe error
      }
      setKokoroStatus('not_installed');
      setKokoroMessage('No running Kokoro endpoint detected. Install & start Kokoro locally first, then click Re-check.');
      return 'not_installed' as KokoroStatus;
    }
  };

  const handleStartKokoro = async () => {
    setKokoroStatus('checking');
    setKokoroMessage(null);
    try {
      const res = await fetch('/api/tts/kokoro/start', { method: 'POST' });
      if (!res.ok) throw new Error('Launcher endpoint unavailable');
      const data = await res.json();
      if (data.status === 'running') {
        setKokoroStatus('running');
        if (data.url) setKokoroUrl(data.url);
        toast.success(`Kokoro is running (${data.engine}).`);
      } else if (data.status === 'starting') {
        setKokoroStatus('starting');
        setKokoroMessage(data.message || 'Launching Pinokio — open Kokoro inside Pinokio, then click Re-check.');
        toast.info('Launching Pinokio…');
      } else {
        setKokoroStatus('not_installed');
        setKokoroMessage(data.message || 'Kokoro TTS is not installed on this machine yet.');
      }
    } catch {
      await checkKokoroStatus(false);
    }
  };

  useEffect(() => {
    if (voiceTab === 'kokoro' && kokoroStatus === 'unknown') {
      checkKokoroStatus(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voiceTab]);

  useEffect(() => {
    const loadVoices = () => {
      if (typeof window === 'undefined' || !window.speechSynthesis) return;
      const list = window.speechSynthesis.getVoices();
      setVoices(list);
      if (list.length > 0) {
        const eng = list.find((v) => v.lang.startsWith('en')) || list[0];
        setSelectedVoiceName((curr) => curr || eng.name);
      }
    };
    loadVoices();
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }
    return () => {
      isPlayingFullRef.current = false;
      activeAudioRef.current?.pause();
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const script = scene.script || {
    id: `scrp_${Date.now()}`,
    sceneId: scene.id,
    narration: '',
    wordCount: 0,
    estimatedDuration: 0,
    visualAction: scene.action,
    soundEffects: [],
    musicMood: '',
    pacing: '',
    transition: '',
    emotionLevel: 6,
    narrationStyle: 'dramatic' as NarrationStyle,
    customDirection: '',
    createdAt: new Date(),
  };

  const patchScript = (patch: Partial<typeof script>) => {
    const narration = patch.narration !== undefined ? patch.narration : script.narration;
    const words = narration.trim().split(/\s+/).filter(Boolean).length;
    updateScene(project.id, scene.id, {
      script: {
        ...script,
        ...patch,
        narration,
        wordCount: words,
        estimatedDuration: Number((words * 0.4).toFixed(1)),
      },
    });
  };

  const generateOneScript = async (targetScene: Scene) => {
    const matchedChars =
      targetScene.id === scene.id
        ? sceneChars
        : resolveSceneCharacters(targetScene, projectChars);
    const charSnippet = formatCharacterSnippets(matchedChars);
    const charImgs = matchedChars.flatMap((c) => c.referenceImages || []).slice(0, 3);
    const targetIdx = project.scenes.findIndex((s) => s.id === targetScene.id);
    const previousNarration =
      targetIdx > 0 ? project.scenes[targetIdx - 1]?.script?.narration?.trim() || undefined : undefined;
    const savedDirection = targetScene.script?.customDirection || '';

    const res = await aiClient.generateScript({
      sceneNumber: targetScene.sceneNumber,
      sceneDescription: targetScene.description || targetScene.title,
      setting: targetScene.setting,
      action: targetScene.action,
      mood: targetScene.mood,
      duration: targetScene.duration,
      narrationStyle: targetScene.script?.narrationStyle || script.narrationStyle,
      characterSnippet: charSnippet,
      characterImages: charImgs,
      sceneImage: targetScene.generatedImageUrl || undefined,
      previousNarration,
      customDirection: savedDirection.trim() || undefined,
    });
    await updateScene(
      project.id,
      targetScene.id,
      {
        script: {
          ...res,
          customDirection: savedDirection,
          id: targetScene.script?.id || `scrp_${Date.now()}_${targetScene.sceneNumber}`,
          sceneId: targetScene.id,
          createdAt: new Date(),
        },
      },
      { immediate: true }
    );
  };

  const handleTweakNarration = async () => {
    const current = script.narration.trim();
    const instruction = tweakQuery.trim();
    if (!current || !instruction || isTweaking) return;
    setIsTweaking(true);
    const toastId = toast.loading('Tweaking narration…');
    try {
      const updated = await aiClient.tweakPrompt(current, instruction, 'script');
      patchScript({ narration: updated });
      setTweakQuery('');
      toast.success('Narration updated.', { id: toastId });
    } catch (err: any) {
      toast.error(err.message || 'Tweak failed.', { id: toastId });
    } finally {
      setIsTweaking(false);
    }
  };

  const handleGenerate = async () => {
    setIsGenerating(true);
    const toastId = toast.loading(`Writing Scene ${scene.sceneNumber} script…`);
    try {
      await generateOneScript(scene);
      toast.success('Script ready.', { id: toastId });
    } catch (err: any) {
      toast.error(err.message || 'Script generation failed.', { id: toastId });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleBatchMissing = async () => {
    const targets = project.scenes.filter((s) => !s.script?.narration?.trim());
    if (targets.length === 0) {
      toast.info('Every scene already has narration.');
      return;
    }
    cancelBatchRef.current = false;
    setBatchProgress({ done: 0, total: targets.length });
    let completed = 0;
    try {
      for (const s of targets) {
        if (cancelBatchRef.current) break;
        await generateOneScript(s);
        completed += 1;
        setBatchProgress({ done: completed, total: targets.length });
      }
      if (cancelBatchRef.current) {
        toast.info(`Stopped after ${completed}/${targets.length} scripts (saved).`);
      } else {
        toast.success(`Generated ${completed} scripts.`);
      }
    } catch (err: any) {
      toast.error(`Saved ${completed}/${targets.length}, then failed: ${err.message}`);
    } finally {
      setBatchProgress(null);
    }
  };

  const synthesizeKokoroUrl = async (text: string, idx: number): Promise<string> => {
    const isGradio = kokoroUrl.includes('7860') || kokoroUrl.includes('/predict');
    let audioUrl = '';
    if (isGradio) {
      const gradioBase = kokoroUrl.split('/api/')[0].replace(/\/+$/, '');
      audioUrl = await fetchGradioAudio(
        gradioBase,
        text,
        mapToGradioVoice(kokoroVoice),
        speechRate,
        kokoroFormat
      );
    } else {
      const response = await fetch(kokoroUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'kokoro',
          input: text,
          voice: kokoroVoice,
          response_format: kokoroFormat.toLowerCase(),
          speed: speechRate,
        }),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const blob = await response.blob();
      audioUrl = URL.createObjectURL(blob);
    }
    setSceneAudioUrls((prev) => ({ ...prev, [idx]: audioUrl }));
    return audioUrl;
  };

  const speakBrowserOnce = (text: string): Promise<void> =>
    new Promise((resolve) => {
      if (typeof window === 'undefined' || !window.speechSynthesis || !text.trim()) {
        resolve();
        return;
      }
      const utter = new SpeechSynthesisUtterance(text);
      const voice = voices.find((v) => v.name === selectedVoiceName);
      if (voice) utter.voice = voice;
      utter.rate = speechRate;
      utter.onend = () => resolve();
      utter.onerror = () => resolve();
      window.speechSynthesis.speak(utter);
    });

  const handlePlayBrowser = async () => {
    const text = script.narration.trim();
    if (!text) {
      toast.error('Write or generate narration first.');
      return;
    }
    if (isPausedTTS && typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.resume();
      setIsPausedTTS(false);
      setIsPlayingTTS(true);
      return;
    }
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
      setIsPlayingTTS(true);
      setIsPausedTTS(false);
      await speakBrowserOnce(text);
      setIsPlayingTTS(false);
      setIsPausedTTS(false);
    }
  };

  const handlePlayKokoro = async () => {
    const text = script.narration.trim();
    if (!text) {
      toast.error('Write or generate narration first.');
      return;
    }
    setIsPlayingTTS(true);
    const toastId = toast.loading('Synthesizing Kokoro audio…');
    try {
      const url = await synthesizeKokoroUrl(text, sceneIndex);
      activeAudioRef.current?.pause();
      const audio = new Audio(url);
      activeAudioRef.current = audio;
      audio.onended = () => setIsPlayingTTS(false);
      audio.onerror = () => {
        setIsPlayingTTS(false);
        toast.error('Audio playback failed.');
      };
      setKokoroStatus('running');
      toast.dismiss(toastId);
      await audio.play();
    } catch {
      setIsPlayingTTS(false);
      setKokoroStatus('not_installed');
      setKokoroMessage('Could not reach Kokoro. Make sure it is installed & running, then click Re-check.');
      toast.error('Kokoro offline or not installed.', { id: toastId });
    }
  };

  const handleStopAll = () => {
    isPlayingFullRef.current = false;
    setIsPlayingFullScript(false);
    setIsPlayingTTS(false);
    setIsPausedTTS(false);
    activeAudioRef.current?.pause();
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
  };

  const handleTableRead = async () => {
    if (isPlayingFullScript) {
      handleStopAll();
      return;
    }
    const playable = project.scenes.filter((s) => s.script?.narration?.trim());
    if (playable.length === 0) {
      toast.error('No scene scripts to read yet.');
      return;
    }
    handleStopAll();
    isPlayingFullRef.current = true;
    setIsPlayingFullScript(true);
    setIsPlayingTTS(true);
    toast.info(`Table Read: ${playable.length} scenes`);

    for (const s of playable) {
      if (!isPlayingFullRef.current) break;
      await speakBrowserOnce(s.script!.narration);
    }

    isPlayingFullRef.current = false;
    setIsPlayingFullScript(false);
    setIsPlayingTTS(false);
  };

  const handleDownloadKokoro = async () => {
    if (!script.narration.trim()) {
      toast.error('No narration text to synthesize.');
      return;
    }
    const toastId = toast.loading('Generating downloadable voiceover…');
    try {
      const url = sceneAudioUrls[sceneIndex] || (await synthesizeKokoroUrl(script.narration, sceneIndex));
      const a = document.createElement('a');
      a.href = url;
      a.download = `scene_${scene.sceneNumber}_vo.${kokoroFormat.toLowerCase()}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setKokoroStatus('running');
      toast.success('Voiceover downloaded.', { id: toastId });
    } catch (err: any) {
      setKokoroStatus('not_installed');
      setKokoroMessage('Could not reach Kokoro. Make sure it is installed & running, then click Re-check.');
      toast.error(err.message || 'Download failed — is Kokoro running?', { id: toastId });
    }
  };

  const maxWords = Math.max(8, Math.round((scene.duration || 10) * 2.5));
  const wordCount = script.narration.trim().split(/\s+/).filter(Boolean).length;
  const estDuration = Number((wordCount * 0.4).toFixed(1));
  const overBudget = wordCount > maxWords || estDuration > scene.duration;
  const prevNarration =
    sceneIndex > 0 ? project.scenes[sceneIndex - 1]?.script?.narration?.trim() : '';
  const sourcePills = [
    (scene.description?.trim() || scene.title) ? 'Story' : null,
    scene.setting?.trim() ? 'Setting' : null,
    scene.mood?.trim() ? 'Mood' : null,
    sceneChars.length > 0 ? `Cast: ${sceneChars.map((c) => `@${c.alias}`).join(', ')}` : null,
    scene.generatedImageUrl ? 'Pasted Frame' : null,
    prevNarration ? `Prev Scene VO` : null,
    script.customDirection?.trim() ? 'Direction' : null,
  ].filter(Boolean) as string[];
  const compiledText = project.scenes
    .map((s) => `[Scene ${s.sceneNumber}: ${s.title}]\n${s.script?.narration || '(empty)'}`)
    .join('\n\n');
  const compiledOnlySpeech = project.scenes
    .map((s) => s.script?.narration || '')
    .filter(Boolean)
    .join(' ');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Action Toolbar */}
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          <Button
            variant="primary"
            size="sm"
            icon={isGenerating ? <RefreshCw size={13} /> : <Sparkles size={13} />}
            onClick={handleGenerate}
            disabled={isGenerating || Boolean(batchProgress)}
          >
            {isGenerating ? 'Writing…' : 'Generate Script'}
          </Button>
          {batchProgress ? (
            <Button
              variant="danger"
              size="sm"
              icon={<Square size={12} />}
              onClick={() => { cancelBatchRef.current = true; }}
            >
              Cancel ({batchProgress.done}/{batchProgress.total})
            </Button>
          ) : (
            <Button
              variant="secondary"
              size="sm"
              onClick={handleBatchMissing}
              disabled={isGenerating}
            >
              Batch Missing Scripts
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            icon={<FileText size={13} />}
            onClick={() => setShowCompileModal(true)}
            style={{ border: '1px solid var(--border-default)' }}
          >
            Compile Full VO
          </Button>
        </div>

        <span className={`bf-pill ${overBudget ? 'bf-pill-red' : wordCount > 0 ? 'bf-pill-green' : ''}`}>
          {wordCount} / {maxWords} words · ~{estDuration}s / {scene.duration}s
        </span>
      </div>

      <div className="studio-split-grid">
        {/* Left: Narration Editor */}
        <div className="bf-panel" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div className="studio-form-row">
            <div>
              <label className="bf-label" htmlFor="sc-style">Narration Style</label>
              <select
                id="sc-style"
                className="bf-select"
                value={script.narrationStyle}
                onChange={(e) => patchScript({ narrationStyle: e.target.value as NarrationStyle })}
              >
                {['dramatic', 'casual', 'energetic', 'whispery', 'authoritative', 'playful', 'suspenseful', 'inspirational'].map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
            </div>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '4px' }}>
                <span className="bf-label" style={{ margin: 0 }}>Emotion Level</span>
                <strong>{script.emotionLevel}/10</strong>
              </div>
              <input
                type="range"
                min="1"
                max="10"
                value={script.emotionLevel}
                onChange={(e) => patchScript({ emotionLevel: Number(e.target.value) })}
                style={{ width: '100%', accentColor: 'var(--accent-primary)', marginTop: '8px' }}
              />
            </div>
          </div>

          <div>
            <label className="bf-label" htmlFor="sc-direction">
              Voiceover Direction (Optional)
            </label>
            <textarea
              id="sc-direction"
              className="bf-textarea"
              rows={2}
              style={{ minHeight: '60px', fontSize: '12.5px' }}
              placeholder="Optional: guide what the voiceover should say (e.g. 1st-person inner thought, spoken dialogue, mention a specific clue, keep it mysterious…)"
              value={script.customDirection || ''}
              onChange={(e) => patchScript({ customDirection: e.target.value })}
            />
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '5px', marginTop: '6px' }}>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)', marginRight: '2px' }}>
                Sources sent to AI:
              </span>
              {sourcePills.map((src) => (
                <span
                  key={src}
                  className={`bf-pill ${src === 'Direction' ? 'bf-pill-amber' : ''}`}
                  style={{ fontSize: '10.5px', padding: '1px 7px' }}
                >
                  {src}
                </span>
              ))}
            </div>
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
              <label className="bf-label" htmlFor="sc-narration" style={{ margin: 0 }}>
                Voiceover Narration (Scene {scene.sceneNumber})
              </label>
              <CopyButton text={script.narration} label="Narration" size="sm" />
            </div>
            <textarea
              id="sc-narration"
              className="bf-textarea"
              rows={4}
              placeholder="Write 1–2 punchy spoken sentences timed for this scene…"
              value={script.narration}
              onChange={(e) => patchScript({ narration: e.target.value })}
            />
          </div>

          {/* Tweak with AI */}
          <div style={{ display: 'flex', gap: '8px' }}>
            <input
              className="bf-input"
              style={{ fontSize: '12.5px' }}
              placeholder="Tweak narration (e.g. switch to 1st-person, make it punchier, drop the last line)…"
              value={tweakQuery}
              onChange={(e) => setTweakQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleTweakNarration();
              }}
            />
            <Button
              variant="secondary"
              size="sm"
              onClick={handleTweakNarration}
              disabled={!script.narration.trim() || !tweakQuery.trim() || isTweaking}
            >
              {isTweaking ? '…' : 'Tweak'}
            </Button>
          </div>

          <div className="studio-form-row">
            <div>
              <label className="bf-label" htmlFor="sc-sfx">Sound Effects (comma-separated)</label>
              <input
                id="sc-sfx"
                className="bf-input"
                placeholder="heavy rain, footsteps, synth swell"
                value={script.soundEffects.join(', ')}
                onChange={(e) =>
                  patchScript({
                    soundEffects: e.target.value
                      .split(',')
                      .map((x) => x.trim())
                      .filter(Boolean),
                  })
                }
              />
            </div>
            <div>
              <label className="bf-label" htmlFor="sc-music">Music Mood</label>
              <input
                id="sc-music"
                className="bf-input"
                placeholder="low sub-bass pulse"
                value={script.musicMood}
                onChange={(e) => patchScript({ musicMood: e.target.value })}
              />
            </div>
          </div>

          <div className="studio-form-row">
            <div>
              <label className="bf-label" htmlFor="sc-trans">Transition Out</label>
              <input
                id="sc-trans"
                className="bf-input"
                placeholder="hard cut on beat"
                value={script.transition}
                onChange={(e) => patchScript({ transition: e.target.value })}
              />
            </div>
            <div>
              <label className="bf-label" htmlFor="sc-pacing">Pacing Notes</label>
              <input
                id="sc-pacing"
                className="bf-input"
                placeholder="brief pause before final line"
                value={script.pacing}
                onChange={(e) => patchScript({ pacing: e.target.value })}
              />
            </div>
          </div>
        </div>

        {/* Right: Visual reference + Browser TTS + Advanced Kokoro Disclosure */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {scene.generatedImageUrl ? (
            <div className="bf-panel" style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
              <img
                src={scene.generatedImageUrl}
                alt={`Scene ${scene.sceneNumber}`}
                style={{
                  width: '72px',
                  height: '96px',
                  borderRadius: '6px',
                  objectFit: 'cover',
                  border: '1px solid var(--border-subtle)',
                  flexShrink: 0,
                }}
              />
              <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                <div style={{ fontWeight: 600, color: 'var(--text-primary)', marginBottom: '2px' }}>
                  Vision-aligned narration
                </div>
                Generate Script sends this pasted frame to your vision-capable model so timing matches what is on screen.
              </div>
            </div>
          ) : (
            <div className="bf-panel" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>
                No frame pasted yet — optional, but pasting one lets AI align dialogue to the visual.
              </span>
              {onJumpToStep && (
                <Button variant="secondary" size="sm" onClick={() => onJumpToStep(2)}>
                  Paste Frame (Step 2)
                </Button>
              )}
            </div>
          )}

          {/* Unified 3-Tab Voiceover Studio */}
          {(() => {
            const webSourceText =
              webCopyScope === 'all'
                ? project.scenes
                    .map((s) => s.script?.narration?.trim())
                    .filter(Boolean)
                    .join(' ')
                : script.narration.trim();
            const repeatPromptText = webSourceText
              ? `Repeat the exact text below verbatim — do not add intros, commentary, quotes, or outros:\n\n${webSourceText}`
              : '';
            const copyAndOpenWeb = async (url: string, name: string) => {
              if (!repeatPromptText) {
                toast.error('Write or generate narration first.');
                return;
              }
              try {
                await navigator.clipboard.writeText(repeatPromptText);
                toast.success(`Copied prompt — opening ${name}. Paste, start OBS, then click Read Aloud.`);
              } catch {
                toast.message(`Opening ${name} (copy prompt manually if blocked).`);
              }
              window.open(url, '_blank', 'noopener,noreferrer');
            };

            const kokoroBadge =
              kokoroStatus === 'running'
                ? { cls: 'bf-pill-green', text: 'Running' }
                : kokoroStatus === 'starting'
                ? { cls: 'bf-pill-amber', text: 'Starting…' }
                : kokoroStatus === 'checking'
                ? { cls: 'bf-pill-amber', text: 'Checking…' }
                : kokoroStatus === 'stopped'
                ? { cls: 'bf-pill-amber', text: 'Stopped' }
                : kokoroStatus === 'not_installed'
                ? { cls: 'bf-pill-red', text: 'Not Installed' }
                : { cls: '', text: 'Not Checked' };

            return (
              <div className="bf-panel" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '13.5px', fontWeight: 600 }}>Voiceover Studio</span>
                  <div
                    role="tablist"
                    aria-label="Voiceover method"
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(3, auto)',
                      gap: '4px',
                      backgroundColor: 'var(--bg-primary)',
                      padding: '3px',
                      borderRadius: '8px',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    {(
                      [
                        { id: 'web', label: 'AI Web Voice' },
                        { id: 'browser', label: 'Browser Preview' },
                        { id: 'kokoro', label: 'Local Kokoro' },
                      ] as const
                    ).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        role="tab"
                        aria-selected={voiceTab === t.id}
                        onClick={() => setVoiceTab(t.id)}
                        className={`bf-btn bf-btn-sm ${
                          voiceTab === t.id ? 'bf-btn-primary' : 'bf-btn-ghost'
                        }`}
                        style={{ padding: '4px 9px', fontSize: '11.5px' }}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Tab 1: AI Web Voice (Simple / Free) */}
                {voiceTab === 'web' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <ol
                      style={{
                        margin: 0,
                        padding: '10px 12px 10px 28px',
                        borderRadius: '8px',
                        backgroundColor: 'var(--bg-primary)',
                        border: '1px solid var(--border-subtle)',
                        fontSize: '12px',
                        lineHeight: 1.55,
                        color: 'var(--text-secondary)',
                      }}
                    >
                      <li>
                        Click <strong>Copy &amp; Open Gemini</strong> or <strong>ChatGPT</strong> below.
                      </li>
                      <li>Paste the prompt so the AI repeats your script word-for-word.</li>
                      <li>
                        Start recording desktop audio in <strong>OBS</strong> (or Audacity), then click the <strong>Read Aloud / Listen</strong> button on the AI reply.
                      </li>
                    </ol>

                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                      <div style={{ display: 'flex', gap: '5px' }}>
                        <button
                          type="button"
                          onClick={() => setWebCopyScope('scene')}
                          className={`bf-pill ${webCopyScope === 'scene' ? 'bf-pill-amber' : ''}`}
                          style={{ cursor: 'pointer' }}
                        >
                          This Scene
                        </button>
                        <button
                          type="button"
                          onClick={() => setWebCopyScope('all')}
                          className={`bf-pill ${webCopyScope === 'all' ? 'bf-pill-amber' : ''}`}
                          style={{ cursor: 'pointer' }}
                        >
                          All Scenes
                        </button>
                      </div>
                      <CopyButton text={repeatPromptText} label="Voice repeat prompt" size="sm" />
                    </div>

                    <textarea
                      readOnly
                      className="bf-prompt-box"
                      rows={4}
                      style={{ fontSize: '11.5px', minHeight: '86px' }}
                      value={repeatPromptText}
                      placeholder="Write or generate narration first to build your repeat-verbatim prompt…"
                    />

                    <div className="launch-bar">
                      <Button
                        variant="secondary"
                        size="sm"
                        icon={<Copy size={12} />}
                        disabled={!repeatPromptText}
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(repeatPromptText);
                            toast.success('Copied voice repeat prompt.');
                          } catch {
                            toast.error('Copy failed.');
                          }
                        }}
                      >
                        Copy Prompt
                      </Button>
                      <Button
                        variant="primary"
                        size="sm"
                        icon={<ExternalLink size={12} />}
                        disabled={!repeatPromptText}
                        onClick={() => copyAndOpenWeb('https://gemini.google.com/app', 'Gemini')}
                      >
                        Copy &amp; Open Gemini
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        icon={<ExternalLink size={12} />}
                        disabled={!repeatPromptText}
                        onClick={() => copyAndOpenWeb('https://chatgpt.com', 'ChatGPT')}
                        style={{ border: '1px solid var(--border-default)' }}
                      >
                        Copy &amp; Open ChatGPT
                      </Button>
                    </div>

                    <span style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                      Works with Gemini, ChatGPT, or PocketPal (mobile).
                    </span>
                  </div>
                )}

                {/* Tab 2: Browser Preview */}
                {voiceTab === 'browser' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                      Quick built-in device preview for timing &amp; pacing.
                    </span>
                    <div>
                      <label className="bf-label" htmlFor="tts-voice">Browser Voice</label>
                      <select
                        id="tts-voice"
                        className="bf-select"
                        value={selectedVoiceName}
                        onChange={(e) => setSelectedVoiceName(e.target.value)}
                      >
                        {voices.length > 0 ? (
                          voices.map((v) => (
                            <option key={v.name} value={v.name}>
                              {v.name} ({v.lang})
                            </option>
                          ))
                        ) : (
                          <option value="">System default voice</option>
                        )}
                      </select>
                    </div>
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '4px' }}>
                        <span className="bf-label" style={{ margin: 0 }}>Speed</span>
                        <strong>{speechRate.toFixed(1)}x</strong>
                      </div>
                      <input
                        type="range"
                        min="0.6"
                        max="1.8"
                        step="0.1"
                        value={speechRate}
                        onChange={(e) => setSpeechRate(Number(e.target.value))}
                        style={{ width: '100%', accentColor: 'var(--accent-primary)' }}
                      />
                    </div>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      {isPlayingTTS && !isPlayingFullScript ? (
                        <>
                          <Button
                            variant="secondary"
                            size="sm"
                            icon={<Pause size={13} />}
                            onClick={() => {
                              if (typeof window !== 'undefined' && window.speechSynthesis) {
                                window.speechSynthesis.pause();
                                setIsPausedTTS(true);
                              }
                            }}
                          >
                            Pause
                          </Button>
                          <Button variant="danger" size="sm" icon={<VolumeX size={13} />} onClick={handleStopAll}>
                            Stop
                          </Button>
                        </>
                      ) : (
                        <Button
                          variant="primary"
                          size="sm"
                          icon={<Volume2 size={13} />}
                          onClick={handlePlayBrowser}
                          disabled={!script.narration.trim()}
                        >
                          Play Scene {scene.sceneNumber}
                        </Button>
                      )}
                      <Button
                        variant={isPlayingFullScript ? 'danger' : 'secondary'}
                        size="sm"
                        icon={<Play size={13} />}
                        onClick={handleTableRead}
                      >
                        {isPlayingFullScript ? 'Stop Table Read' : 'Table Read All Scenes'}
                      </Button>
                    </div>
                  </div>
                )}

                {/* Tab 3: Local Kokoro */}
                {voiceTab === 'kokoro' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '8px',
                        flexWrap: 'wrap',
                        padding: '8px 10px',
                        borderRadius: '8px',
                        backgroundColor: 'var(--bg-primary)',
                        border: '1px solid var(--border-subtle)',
                      }}
                    >
                      <span className={`bf-pill ${kokoroBadge.cls}`}>
                        Kokoro: {kokoroBadge.text}
                      </span>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <Button
                          variant="primary"
                          size="sm"
                          icon={kokoroStatus === 'checking' ? <RefreshCw size={12} /> : <Play size={12} />}
                          onClick={handleStartKokoro}
                          disabled={kokoroStatus === 'checking'}
                        >
                          {kokoroStatus === 'running' ? 'Re-check' : 'Start Kokoro'}
                        </Button>
                      </div>
                    </div>

                    {kokoroStatus === 'not_installed' && (
                      <div className="bf-banner bf-banner-warn" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '8px', fontSize: '12.5px' }}>
                        <span>
                          <strong>Install first:</strong> {kokoroMessage || 'Kokoro TTS isn’t installed yet. Install it via Pinokio or Kokoro-FastAPI, then click Re-check.'}
                        </span>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                          <a
                            href="https://www.google.com/search?q=how+to+install+kokoro+tts+pinokio+or+fastapi"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="bf-btn bf-btn-primary bf-btn-sm"
                            style={{ textDecoration: 'none' }}
                          >
                            How to Install Kokoro (Google Search) <ExternalLink size={12} />
                          </a>
                          <Button variant="secondary" size="sm" onClick={() => checkKokoroStatus(false)}>
                            Re-check
                          </Button>
                        </div>
                      </div>
                    )}

                    {(kokoroStatus === 'starting' || kokoroStatus === 'stopped') && kokoroMessage && (
                      <div className="bf-banner" style={{ fontSize: '12px', gap: '8px' }}>
                        <span>{kokoroMessage}</span>
                        <Button variant="secondary" size="sm" onClick={() => checkKokoroStatus(false)}>
                          Re-check
                        </Button>
                      </div>
                    )}

                    <div className="studio-form-row">
                      <div>
                        <label className="bf-label" htmlFor="kok-voice">Kokoro Voice</label>
                        <select
                          id="kok-voice"
                          className="bf-select"
                          value={kokoroVoice}
                          onChange={(e) => setKokoroVoice(e.target.value)}
                        >
                          {Object.keys(GRADIO_VOICE_MAP).map((vk) => (
                            <option key={vk} value={vk}>
                              {vk} — {GRADIO_VOICE_MAP[vk]}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="bf-label" htmlFor="kok-fmt">Format</label>
                        <select
                          id="kok-fmt"
                          className="bf-select"
                          value={kokoroFormat}
                          onChange={(e) => setKokoroFormat(e.target.value as 'WAV' | 'MP3')}
                        >
                          <option value="WAV">WAV</option>
                          <option value="MP3">MP3</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '4px' }}>
                        <span className="bf-label" style={{ margin: 0 }}>Speed</span>
                        <strong>{speechRate.toFixed(1)}x</strong>
                      </div>
                      <input
                        type="range"
                        min="0.6"
                        max="1.8"
                        step="0.1"
                        value={speechRate}
                        onChange={(e) => setSpeechRate(Number(e.target.value))}
                        style={{ width: '100%', accentColor: 'var(--accent-primary)' }}
                      />
                    </div>

                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      {isPlayingTTS && !isPlayingFullScript ? (
                        <Button variant="danger" size="sm" icon={<VolumeX size={13} />} onClick={handleStopAll}>
                          Stop
                        </Button>
                      ) : (
                        <Button
                          variant="primary"
                          size="sm"
                          icon={<Volume2 size={13} />}
                          onClick={handlePlayKokoro}
                          disabled={!script.narration.trim()}
                        >
                          Play Scene {scene.sceneNumber} (Kokoro)
                        </Button>
                      )}
                      <Button
                        variant="secondary"
                        size="sm"
                        icon={<Download size={13} />}
                        onClick={handleDownloadKokoro}
                        disabled={!script.narration.trim()}
                      >
                        Download Audio
                      </Button>
                    </div>

                    <details className="bf-disclosure">
                      <summary style={{ padding: '8px 12px', fontSize: '12px' }}>
                        <span>Endpoint Settings</span>
                        <ChevronDown size={14} style={{ color: 'var(--text-muted)' }} />
                      </summary>
                      <div className="bf-disclosure-content" style={{ padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            className={`bf-pill ${kokoroUrl.includes('8880') ? 'bf-pill-amber' : ''}`}
                            style={{ cursor: 'pointer' }}
                            onClick={() => setKokoroUrl('http://localhost:8880/v1/audio/speech')}
                          >
                            FastAPI :8880
                          </button>
                          <button
                            type="button"
                            className={`bf-pill ${kokoroUrl.includes('7860') ? 'bf-pill-amber' : ''}`}
                            style={{ cursor: 'pointer' }}
                            onClick={() => setKokoroUrl('http://127.0.0.1:7860')}
                          >
                            Pinokio Gradio :7860
                          </button>
                        </div>
                        <input
                          className="bf-input font-mono"
                          style={{ fontSize: '11.5px' }}
                          value={kokoroUrl}
                          onChange={(e) => setKokoroUrl(e.target.value)}
                          placeholder="http://localhost:8880/v1/audio/speech"
                        />
                      </div>
                    </details>
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      </div>

      {/* Compile Full VO Modal */}
      <Modal
        isOpen={showCompileModal}
        onClose={() => setShowCompileModal(false)}
        title="Compiled Master Voiceover Script"
        size="md"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <textarea
            readOnly
            className="bf-prompt-box"
            rows={12}
            value={compiledText}
          />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
            <CopyButton text={compiledOnlySpeech} label="Spoken lines only" size="md" />
            <Button variant="secondary" size="sm" onClick={() => setShowCompileModal(false)}>
              Close
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
