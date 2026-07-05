import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useProjectStore } from '../store/useProjectStore';
import { useCharacterStore } from '../store/useCharacterStore';
import { useUIStore } from '../store/useUIStore';
import { Card } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { Input } from '../components/common/Input';
import { TextArea } from '../components/common/TextArea';
import { Select } from '../components/common/Select';
import { Modal } from '../components/common/Modal';
import { Badge } from '../components/common/Badge';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { CopyButton } from '../components/common/CopyButton';
import { Sparkles, RefreshCw, FileText, CheckCircle2, AlertTriangle, Play, HelpCircle } from 'lucide-react';
import { toast } from 'sonner';
import { aiClient } from '../api/client';
import { SceneScript, NarrationStyle } from '../types/script';

export const ScriptWriterPage: React.FC = () => {
  const { projectId } = useParams<{ projectId: string }>();
  const { activeProject, loadProjectById, updateScene, updateProject } = useProjectStore();
  const { characters, loadCharacters } = useCharacterStore();
  const { activeSceneIndex, setActiveSceneIndex, setActiveProjectId, setActivePage } = useUIStore();

  const [isGenerating, setIsGenerating] = useState(false);
  const [isBatchGenerating, setIsBatchGenerating] = useState(false);
  const [showCompilerModal, setShowCompilerModal] = useState(false);

  // Script states
  const [narrationStyle, setNarrationStyle] = useState<NarrationStyle>('dramatic');
  const [emotionLevel, setEmotionLevel] = useState(5);
  const [narrationText, setNarrationText] = useState('');
  const [soundEffects, setSoundEffects] = useState('');
  const [musicMood, setMusicMood] = useState('');
  const [pacing, setPacing] = useState('');
  const [transition, setTransition] = useState('');

  useEffect(() => {
    if (projectId) {
      loadProjectById(projectId);
      loadCharacters();
      setActiveProjectId(projectId);
      setActivePage('scripts');
    }
  }, [projectId, loadProjectById, loadCharacters, setActiveProjectId, setActivePage]);

  // Load selected scene script details
  const scenes = activeProject?.scenes || [];
  const selectedScene = scenes[activeSceneIndex] || scenes[0];

  useEffect(() => {
    if (selectedScene) {
      const scr = selectedScene.script;
      setNarrationStyle(scr?.narrationStyle || 'dramatic');
      setEmotionLevel(scr?.emotionLevel || 5);
      setNarrationText(scr?.narration || '');
      setSoundEffects(scr?.soundEffects?.join(', ') || '');
      setMusicMood(scr?.musicMood || '');
      setPacing(scr?.pacing || '');
      setTransition(scr?.transition || '');
    }
  }, [selectedScene, activeSceneIndex]);

  if (!activeProject) {
    return <LoadingSpinner label="Loading script writer..." />;
  }

  const handleUpdateScriptField = async (field: keyof SceneScript | string, value: any) => {
    if (!selectedScene) return;
    
    const currentScript = selectedScene.script || {
      id: `scrp_${Date.now()}`,
      sceneId: selectedScene.id,
      narration: '',
      wordCount: 0,
      estimatedDuration: 0,
      visualAction: selectedScene.action,
      soundEffects: [],
      musicMood: '',
      pacing: '',
      transition: '',
      emotionLevel: 5,
      narrationStyle: 'dramatic',
      createdAt: new Date(),
    };

    let updatedScript: SceneScript;

    if (field === 'soundEffects') {
      const sfxArray = typeof value === 'string' ? value.split(',').map((s) => s.trim()).filter(Boolean) : value;
      updatedScript = { ...currentScript, soundEffects: sfxArray };
    } else if (field === 'narration') {
      const text = value as string;
      const wordCount = text.split(/\s+/).filter(Boolean).length;
      const duration = wordCount * 0.4; // 0.4s per word standard voicing rate
      updatedScript = { ...currentScript, narration: text, wordCount, estimatedDuration: duration };
    } else {
      updatedScript = { ...currentScript, [field]: value };
    }

    await updateScene(activeProject.id, selectedScene.id, {
      script: updatedScript,
    });
  };

  const handleGenerateScript = async () => {
    if (!selectedScene) return;

    setIsGenerating(true);
    toast.loading('AI copywriter is drafting dialogue...');

    const character = characters.find((c) => activeProject.characterIds.includes(c.id));
    const charSnippet = character ? `${character.name} (@${character.alias}): ${character.promptSnippet}` : '';

    try {
      const generated = await aiClient.generateScript({
        sceneNumber: selectedScene.sceneNumber,
        sceneDescription: selectedScene.description,
        action: selectedScene.action,
        narrationStyle,
        characterSnippet: charSnippet,
      });

      const nextScript: SceneScript = {
        id: `scrp_${Date.now()}`,
        sceneId: selectedScene.id,
        ...generated,
        createdAt: new Date(),
      };

      await updateScene(activeProject.id, selectedScene.id, {
        script: nextScript,
      });

      toast.dismiss();
      toast.success('Generated scene script successfully!');
    } catch (err: any) {
      toast.dismiss();
      console.error(err);
      toast.error('Failed to generate script.');
    } finally {
      setIsGenerating(false);
    }
  };

  // Seq generate all 6 scene scripts
  const handleBatchGenerate = async () => {
    setIsBatchGenerating(true);
    toast.loading('AI is drafting script lines for all 6 scenes...');
    
    try {
      const character = characters.find((c) => activeProject.characterIds.includes(c.id));
      const charSnippet = character ? `${character.name} (@${character.alias}): ${character.promptSnippet}` : '';

      const updatedScenes = [...scenes];

      for (let i = 0; i < scenes.length; i++) {
        const s = scenes[i];
        
        const generated = await aiClient.generateScript({
          sceneNumber: s.sceneNumber,
          sceneDescription: s.description,
          action: s.action,
          narrationStyle,
          characterSnippet: charSnippet,
        });

        const nextScript: SceneScript = {
          id: `scrp_${Date.now()}_${i}`,
          sceneId: s.id,
          ...generated,
          createdAt: new Date(),
        };

        updatedScenes[i] = {
          ...s,
          script: nextScript,
        };
      }

      await updateProject(activeProject.id, { scenes: updatedScenes });
      toast.dismiss();
      toast.success('Batch script drafting completed successfully!');
    } catch (err: any) {
      toast.dismiss();
      console.error(err);
      toast.error('Failed to complete batch scripts drafting.');
    } finally {
      setIsBatchGenerating(false);
    }
  };

  // Compile narration voiceover lines
  const getCompiledNarrationLines = (): string => {
    return scenes
      .map((s) => `[Scene ${s.sceneNumber}] (${s.storyBeat.toUpperCase()})\n"${s.script?.narration || '(No script written yet)'}"`)
      .join('\n\n');
  };

  const wordCount = narrationText.split(/\s+/).filter(Boolean).length;
  const estDuration = wordCount * 0.4;
  const isPacingWarning = wordCount > 25 || estDuration > selectedScene.duration;

  return (
    <div className="animate-fade-in flex flex-col gap-lg w-full" style={{ paddingBottom: 'var(--space-2xl)' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-subtle)', paddingBottom: 'var(--space-md)' }}>
        <div>
          <h2 style={{ fontSize: 'var(--text-xl)' }}>📝 Script Writer</h2>
          <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>
            Draft voiceover dialogue, pacing cues, sound effects, and transitions. Maintain strict duration limits.
          </span>
        </div>
        
        <div style={{ display: 'flex', gap: 'var(--space-sm)' }}>
          <Button variant="secondary" onClick={() => setShowCompilerModal(true)}>
            <FileText size={14} style={{ marginRight: '4px' }} />
            Compile VO Script
          </Button>
          <Button variant="primary" onClick={handleBatchGenerate} disabled={isBatchGenerating}>
            {isBatchGenerating ? <RefreshCw className="animate-spin" size={14} /> : <Sparkles size={14} style={{ marginRight: '4px' }} />}
            Batch Draft All Scripts
          </Button>
        </div>
      </div>

      {/* Navigation scene selector */}
      <div style={{ display: 'flex', gap: 'var(--space-sm)', overflowX: 'auto' }}>
        {scenes.map((s, idx) => (
          <Button
            key={s.id}
            variant={idx === activeSceneIndex ? 'primary' : 'secondary'}
            onClick={() => setActiveSceneIndex(idx)}
            size="sm"
          >
            Scene {s.sceneNumber}
          </Button>
        ))}
      </div>

      {/* Main split grid */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: 'var(--space-xl)', alignItems: 'flex-start' }}>
        {/* Left Inputs */}
        <Card style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-md)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-subtle)', paddingBottom: 'var(--space-sm)' }}>
            <h3 style={{ fontSize: 'var(--text-base)', margin: 0 }}>Script Details: Scene {selectedScene.sceneNumber}</h3>
            {selectedScene.script ? <Badge variant="success">Completed</Badge> : <Badge variant="secondary">Empty</Badge>}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-md)' }}>
            <Select
              label="Narration Voice Style"
              value={narrationStyle}
              onChange={(e) => {
                setNarrationStyle(e.target.value as NarrationStyle);
                handleUpdateScriptField('narrationStyle', e.target.value);
              }}
              options={[
                { value: 'dramatic', label: 'Dramatic / Cinematic' },
                { value: 'casual', label: 'Casual / Friendly' },
                { value: 'energetic', label: 'Energetic / Fast-paced' },
                { value: 'whispery', label: 'Whispery / Suspenseful' },
                { value: 'authoritative', label: 'Authoritative / Documentarian' },
                { value: 'playful', label: 'Playful / Comedy' },
                { value: 'inspirational', label: 'Inspirational / Motivating' },
              ]}
            />

            {/* Slider for Emotion intensity */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-xs)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 'var(--text-xs)' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Emotion Intensity</span>
                <strong>Level {emotionLevel}/10</strong>
              </div>
              <input
                type="range"
                min="1"
                max="10"
                value={emotionLevel}
                onChange={(e) => {
                  setEmotionLevel(parseInt(e.target.value));
                  handleUpdateScriptField('emotionLevel', parseInt(e.target.value));
                }}
                style={{ accentColor: 'var(--accent-primary)', width: '100%', marginTop: '8px' }}
              />
            </div>
          </div>

          <TextArea
            label="Audio Narration / Voiceover Script"
            placeholder="Type voiceover script text here... Keep it under 25 words."
            value={narrationText}
            onChange={(e) => {
              setNarrationText(e.target.value);
              handleUpdateScriptField('narration', e.target.value);
            }}
            rows={4}
          />

          {/* Words and Duration counters */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '10px var(--space-md)',
              borderRadius: 'var(--radius-sm)',
              backgroundColor: isPacingWarning ? 'rgba(252, 184, 92, 0.06)' : 'rgba(76, 220, 140, 0.06)',
              border: `1px solid ${isPacingWarning ? 'var(--accent-warning)' : 'var(--border-subtle)'}`,
              transition: 'all var(--duration-fast)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: 'var(--text-xs)', color: isPacingWarning ? 'var(--accent-warning)' : 'var(--text-secondary)' }}>
              {isPacingWarning ? <AlertTriangle size={14} /> : <CheckCircle2 size={14} style={{ color: 'var(--accent-success)' }} />}
              <span>
                Words: <strong>{wordCount} / 25</strong> | Est. Duration: <strong>{estDuration.toFixed(1)}s / {selectedScene.duration}s</strong>
              </span>
            </div>
            
            {isPacingWarning && (
              <span style={{ fontSize: '10px', color: 'var(--accent-warning)', fontWeight: 600 }}>
                Narration speed too fast!
              </span>
            )}
          </div>

          <Button variant="primary" onClick={handleGenerateScript} disabled={isGenerating}>
            {isGenerating ? <RefreshCw className="animate-spin" size={14} /> : <Sparkles size={14} style={{ marginRight: '6px' }} />}
            Draft Scene Script with AI
          </Button>
        </Card>

        {/* Right SFX/Atmosphere inputs */}
        <Card style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-md)' }}>
          <h3 style={{ fontSize: 'var(--text-base)', borderBottom: '1px solid var(--border-subtle)', paddingBottom: 'var(--space-sm)' }}>
            Sound & Pacing Context
          </h3>

          <Input
            label="Background Music Mood"
            placeholder="e.g. dark synthwave, slow epic orchestral strings"
            value={musicMood}
            onChange={(e) => {
              setMusicMood(e.target.value);
              handleUpdateScriptField('musicMood', e.target.value);
            }}
          />

          <Input
            label="Sound Effects (SFX)"
            placeholder="e.g. low rumbling wind, distant metal clangs"
            value={soundEffects}
            onChange={(e) => {
              setSoundEffects(e.target.value);
              handleUpdateScriptField('soundEffects', e.target.value);
            }}
            helperText="Separate by commas"
          />

          <Input
            label="Scene Transition"
            placeholder="e.g. smash cut, slow cross dissolve"
            value={transition}
            onChange={(e) => {
              setTransition(e.target.value);
              handleUpdateScriptField('transition', e.target.value);
            }}
          />

          <TextArea
            label="Voice Pacing Notes"
            placeholder="e.g. Pause for 1 second after first word, whisper..."
            value={pacing}
            onChange={(e) => {
              setPacing(e.target.value);
              handleUpdateScriptField('pacing', e.target.value);
            }}
            rows={2}
          />
        </Card>
      </div>

      {/* Compiled script modal */}
      <Modal
        isOpen={showCompilerModal}
        onClose={() => setShowCompilerModal(false)}
        title="Compiled Voice Over Narration Script"
        size="md"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-md)' }}>
          <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>
            Copy this compiled dialogue text to feed into AI Voice Generators like ElevenLabs or Google Cloud TTS.
          </p>
          <textarea
            readOnly
            value={getCompiledNarrationLines()}
            style={{
              width: '100%',
              height: '300px',
              padding: 'var(--space-md)',
              backgroundColor: 'var(--bg-primary)',
              color: 'var(--text-primary)',
              border: '1px solid var(--border-default)',
              borderRadius: 'var(--radius-sm)',
              fontFamily: 'var(--font-mono)',
              fontSize: 'var(--text-xs)',
              lineHeight: 1.5,
              resize: 'none',
              outline: 'none',
            }}
          />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-sm)' }}>
            <CopyButton text={scenes.map((s) => s.script?.narration || '').filter(Boolean).join(' ')} label="Full Narration Text Only" size="md" />
            <Button variant="secondary" onClick={() => setShowCompilerModal(false)}>Close</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
export default ScriptWriterPage;
