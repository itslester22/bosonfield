import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useProjectStore } from '../store/useProjectStore';
import { useCharacterStore } from '../store/useCharacterStore';
import { usePresetStore } from '../store/usePresetStore';
import { useUIStore } from '../store/useUIStore';
import { Card } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { Select } from '../components/common/Select';
import { Input } from '../components/common/Input';
import { Badge } from '../components/common/Badge';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { CopyButton } from '../components/common/CopyButton';
import { Sparkles, RefreshCw, Video, Camera, ArrowRight, ArrowLeftRight } from 'lucide-react';
import { toast } from 'sonner';
import { aiClient } from '../api/client';
import { VideoPrompt } from '../types/prompt';

export const VideoPromptStudioPage: React.FC = () => {
  const { projectId } = useParams<{ projectId: string }>();
  const { activeProject, loadProjectById, updateScene, updateProject } = useProjectStore();
  const { characters, loadCharacters } = useCharacterStore();
  const { activeSceneIndex, setActiveSceneIndex, setActiveProjectId, setActivePage } = useUIStore();
  const { cameraMovements, shotTypes, aspectRatios } = usePresetStore();

  const [isGenerating, setIsGenerating] = useState(false);
  const [isBatchGenerating, setIsBatchGenerating] = useState(false);

  // Form states
  const [motionPreset, setMotionPreset] = useState('dolly_in');
  const [motionSpeed, setMotionSpeed] = useState<'slow' | 'medium' | 'fast'>('medium');
  const [shotTypeOverride, setShotTypeOverride] = useState('MS');
  const [sec_0_3, setSec_0_3] = useState('');
  const [sec_3_7, setSec_3_7] = useState('');
  const [sec_7_10, setSec_7_10] = useState('');
  const [selectedAspectRatio, setSelectedAspectRatio] = useState('9:16');

  useEffect(() => {
    if (activeProject) {
      const defaultAspect = activeProject.platform === 'youtube' ? '16:9' : '9:16';
      setSelectedAspectRatio(activeProject.aspectRatio || defaultAspect);
    }
  }, [activeProject]);

  const handleAspectChange = async (aspect: string) => {
    setSelectedAspectRatio(aspect);
    if (activeProject) {
      await updateProject(activeProject.id, {
        aspectRatio: aspect
      });
      toast.success(`Aspect ratio updated to ${aspect}`);
    }
  };

  useEffect(() => {
    if (projectId) {
      loadProjectById(projectId);
      loadCharacters();
      setActiveProjectId(projectId);
      setActivePage('video');
    }
  }, [projectId, loadProjectById, loadCharacters, setActiveProjectId, setActivePage]);

  const scenes = activeProject?.scenes || [];
  const selectedScene = scenes[activeSceneIndex] || scenes[0];

  useEffect(() => {
    if (selectedScene) {
      const vp = selectedScene.videoPrompt;
      setMotionPreset(vp?.camera?.movement || selectedScene.camera.movement || 'dolly_in');
      setMotionSpeed(vp?.camera?.speed || selectedScene.camera.movementSpeed || 'medium');
      setShotTypeOverride(vp?.camera?.type || selectedScene.camera.shotType || 'MS');
      setSec_0_3(vp?.motionBreakdown?.seconds_0_3 || '');
      setSec_3_7(vp?.motionBreakdown?.seconds_3_7 || '');
      setSec_7_10(vp?.motionBreakdown?.seconds_7_10 || '');
    }
  }, [selectedScene, activeSceneIndex]);

  if (!activeProject) {
    return <LoadingSpinner label="Loading video prompt studio..." />;
  }

  const handleUpdateVideoField = async (field: string, value: any) => {
    if (!selectedScene) return;

    const currentVp = selectedScene.videoPrompt || {
      id: `vidp_${Date.now()}`,
      sceneId: selectedScene.id,
      veoPrompt: '',
      runwayPrompt: '',
      klingPrompt: '',
      generalPrompt: '',
      motionBreakdown: { seconds_0_3: '', seconds_3_7: '', seconds_7_10: '' },
      camera: { type: selectedScene.camera.shotType, movement: selectedScene.camera.movement, speed: selectedScene.camera.movementSpeed },
      continuityNote: '',
      createdAt: new Date(),
    };

    let updatedVp: VideoPrompt;

    if (field.startsWith('motionBreakdown.')) {
      const sub = field.split('.')[1];
      updatedVp = {
        ...currentVp,
        motionBreakdown: {
          ...currentVp.motionBreakdown,
          [sub]: value,
        },
      };
    } else if (field.startsWith('camera.')) {
      const sub = field.split('.')[1];
      updatedVp = {
        ...currentVp,
        camera: {
          ...currentVp.camera,
          [sub]: value,
        },
      };
    } else {
      updatedVp = { ...currentVp, [field]: value };
    }

    await updateScene(activeProject.id, selectedScene.id, {
      videoPrompt: updatedVp,
    });
  };

  const handleGenerateVideoPrompt = async () => {
    if (!selectedScene) return;

    setIsGenerating(true);
    toast.loading('AI director is calculating motion physics parameters...');

    const character = characters.find((c) => activeProject.characterIds.includes(c.id));
    const charSnippet = character ? `${character.name} (@${character.alias}): ${character.promptSnippet}` : '';
    const charImages = character?.referenceImages?.length ? character.referenceImages : undefined;
    
    // Continuity note from previous scene if available
    const prevScene = activeSceneIndex > 0 ? scenes[activeSceneIndex - 1] : null;
    const continuityNote = prevScene
      ? `Maintains continuity from Scene ${prevScene.sceneNumber}: "${prevScene.description}" where setting is "${prevScene.setting}".`
      : '';

    try {
      const generated = await aiClient.generateVideoPrompt({
        sceneNumber: selectedScene.sceneNumber,
        sceneDescription: selectedScene.description,
        setting: selectedScene.setting,
        action: selectedScene.action,
        cameraConfig: `${shotTypeOverride} framing, ${motionPreset} movement (${motionSpeed} speed)`,
        lightingConfig: `${selectedScene.lighting.setup} setup, grade: ${selectedScene.lighting.colorGrade}`,
        characterSnippet: charSnippet,
        characterImages: charImages,
        sceneImage: selectedScene.generatedImageUrl || undefined,
        continuityNote,
        aspectRatio: selectedAspectRatio,
      });

      const nextVp: VideoPrompt = {
        id: `vidp_${Date.now()}`,
        sceneId: selectedScene.id,
        ...generated,
        createdAt: new Date(),
      };

      await updateScene(activeProject.id, selectedScene.id, {
        videoPrompt: nextVp,
      });

      toast.dismiss();
      toast.success('Generated video prompts successfully!');
    } catch (err: any) {
      toast.dismiss();
      console.error(err);
      toast.error('Failed to generate video prompts.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleBatchGenerate = async () => {
    setIsBatchGenerating(true);
    toast.loading('AI is drafting video prompts for all 6 scenes...');

    try {
      const character = characters.find((c) => activeProject.characterIds.includes(c.id));
      const charSnippet = character ? `${character.name} (@${character.alias}): ${character.promptSnippet}` : '';
      const charImages = character?.referenceImages?.length ? character.referenceImages : undefined;

      const updatedScenes = [...scenes];

      for (let i = 0; i < scenes.length; i++) {
        const s = scenes[i];
        
        const prevScene = i > 0 ? scenes[i - 1] : null;
        const continuityNote = prevScene
          ? `Maintains continuity from Scene ${prevScene.sceneNumber}: "${prevScene.description}" where setting is "${prevScene.setting}".`
          : '';

        const generated = await aiClient.generateVideoPrompt({
          sceneNumber: s.sceneNumber,
          sceneDescription: s.description,
          setting: s.setting,
          action: s.action,
          cameraConfig: `${s.camera.shotType} framing, ${s.camera.movement} movement (${s.camera.movementSpeed} speed)`,
          lightingConfig: `${s.lighting.setup} setup, grade: ${s.lighting.colorGrade}`,
          characterSnippet: charSnippet,
          characterImages: charImages,
          sceneImage: s.generatedImageUrl || undefined,
          continuityNote,
          aspectRatio: selectedAspectRatio,
        });

        const nextVp: VideoPrompt = {
          id: `vidp_${Date.now()}_${i}`,
          sceneId: s.id,
          ...generated,
          createdAt: new Date(),
        };

        updatedScenes[i] = {
          ...s,
          videoPrompt: nextVp,
        };
      }

      await updateProject(activeProject.id, { scenes: updatedScenes });
      toast.dismiss();
      toast.success('Batch video prompts generation completed!');
    } catch (err: any) {
      toast.dismiss();
      console.error(err);
      toast.error('Failed to complete batch video prompts.');
    } finally {
      setIsBatchGenerating(false);
    }
  };

  return (
    <div className="animate-fade-in flex flex-col gap-lg w-full" style={{ paddingBottom: 'var(--space-2xl)' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-subtle)', paddingBottom: 'var(--space-md)' }}>
        <div>
          <h2 style={{ fontSize: 'var(--text-xl)' }}>🎥 Video Prompt Studio</h2>
          <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>
            Draft platform-specific video generation instructions optimized for Veo, Runway, and Kling models.
          </span>
        </div>
        
        <Button variant="secondary" onClick={handleBatchGenerate} disabled={isBatchGenerating}>
          {isBatchGenerating ? <RefreshCw className="animate-spin" size={14} /> : <Sparkles size={14} style={{ marginRight: '4px' }} />}
          Batch Generate All Video Prompts
        </Button>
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

      {/* Main Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: 'var(--space-xl)', alignItems: 'flex-start' }}>
        {/* Left Inputs */}
        <Card style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-md)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-subtle)', paddingBottom: 'var(--space-sm)' }}>
            <h3 style={{ fontSize: 'var(--text-base)', margin: 0 }}>Motion Configuration: Scene {selectedScene.sceneNumber}</h3>
            {selectedScene.videoPrompt ? <Badge variant="success">Completed</Badge> : <Badge variant="secondary">Empty</Badge>}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 'var(--space-sm)' }}>
            <Select
              label="Framing Override"
              value={shotTypeOverride}
              onChange={(e) => {
                setShotTypeOverride(e.target.value);
                handleUpdateVideoField('camera.type', e.target.value);
              }}
              options={shotTypes.map((st) => ({ value: st.id.toUpperCase(), label: st.label }))}
            />

            <Select
              label="Camera Motion"
              value={motionPreset}
              onChange={(e) => {
                setMotionPreset(e.target.value);
                handleUpdateVideoField('camera.movement', e.target.value);
              }}
              options={cameraMovements.map((cm) => ({ value: cm.id, label: cm.label }))}
            />

            <Select
              label="Speed Dial"
              value={motionSpeed}
              onChange={(e) => {
                setMotionSpeed(e.target.value as any);
                handleUpdateVideoField('camera.speed', e.target.value);
              }}
              options={[
                { value: 'slow', label: 'Slow Movement' },
                { value: 'medium', label: 'Medium Speed' },
                { value: 'fast', label: 'Fast Panning' },
              ]}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-sm)' }}>
            <Select
              label="Aspect Ratio Override"
              value={selectedAspectRatio}
              onChange={(e) => handleAspectChange(e.target.value)}
              options={aspectRatios.map((a) => ({ value: a.id, label: `${a.icon} ${a.label}` }))}
            />
            <div />
          </div>

          {/* Action timeline (0-3s, 3-7s, 7-10s) */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-sm)' }}>
            <label style={{ fontSize: 'var(--text-xs)', fontWeight: 500, color: 'var(--text-secondary)' }}>
              Camera Action / Motion Timeline (10 seconds total)
            </label>
            
            <Input
              label="0s - 3s (Opening action)"
              placeholder="Describe starting frame static layout or camera acceleration..."
              value={sec_0_3}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                setSec_0_3(e.target.value);
                handleUpdateVideoField('motionBreakdown.seconds_0_3', e.target.value);
              }}
            />

            <Input
              label="3s - 7s (Main action beat)"
              placeholder="Describe subject movements or physics simulations occurring in core clip..."
              value={sec_3_7}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                setSec_3_7(e.target.value);
                handleUpdateVideoField('motionBreakdown.seconds_3_7', e.target.value);
              }}
            />

            <Input
              label="7s - 10s (Transition alignment)"
              placeholder="Describe closing visual layout or camera deceleration to match next scene..."
              value={sec_7_10}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                setSec_7_10(e.target.value);
                handleUpdateVideoField('motionBreakdown.seconds_7_10', e.target.value);
              }}
            />
          </div>

          <Button variant="primary" onClick={handleGenerateVideoPrompt} disabled={isGenerating}>
            {isGenerating ? <RefreshCw className="animate-spin" size={14} /> : <Sparkles size={14} style={{ marginRight: '6px' }} />}
            Generate Platform Prompts with AI
          </Button>
        </Card>

        {/* Right Output Panel */}
        <div className="flex flex-col gap-md">
          {selectedScene?.videoPrompt ? (
            <>
              {/* Google Veo */}
              <Card style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-xs)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Badge variant="primary">Google Veo 3.0</Badge>
                  <CopyButton text={selectedScene.videoPrompt.veoPrompt} label="Google Veo prompt" size="sm" />
                </div>
                <div
                  style={{
                    backgroundColor: 'var(--bg-primary)',
                    padding: 'var(--space-sm) var(--space-md)',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border-subtle)',
                    fontSize: 'var(--text-xs)',
                    fontFamily: 'var(--font-mono)',
                    lineHeight: 1.4,
                  }}
                >
                  {selectedScene.videoPrompt.veoPrompt}
                </div>
              </Card>

              {/* Runway Gen-3 */}
              <Card style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-xs)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Badge variant="info">Runway Gen-3 Alpha</Badge>
                  <CopyButton text={selectedScene.videoPrompt.runwayPrompt} label="Runway Gen-3 prompt" size="sm" />
                </div>
                <div
                  style={{
                    backgroundColor: 'var(--bg-primary)',
                    padding: 'var(--space-sm) var(--space-md)',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border-subtle)',
                    fontSize: 'var(--text-xs)',
                    fontFamily: 'var(--font-mono)',
                    lineHeight: 1.4,
                  }}
                >
                  {selectedScene.videoPrompt.runwayPrompt}
                </div>
              </Card>

              {/* Kling AI */}
              <Card style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-xs)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Badge variant="success">Kling 1.5 / 2.0</Badge>
                  <CopyButton text={selectedScene.videoPrompt.klingPrompt} label="Kling AI prompt" size="sm" />
                </div>
                <div
                  style={{
                    backgroundColor: 'var(--bg-primary)',
                    padding: 'var(--space-sm) var(--space-md)',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border-subtle)',
                    fontSize: 'var(--text-xs)',
                    fontFamily: 'var(--font-mono)',
                    lineHeight: 1.4,
                  }}
                >
                  {selectedScene.videoPrompt.klingPrompt}
                </div>
              </Card>

              {/* Continuity and transitions */}
              {selectedScene.videoPrompt.continuityNote && (
                <Card style={{ borderLeft: '3px solid var(--accent-success)', display: 'flex', flexDirection: 'column', gap: 'var(--space-xs)', fontSize: 'var(--text-xs)' }}>
                  <strong style={{ color: 'var(--accent-success)' }}>Continuity / Transition Helper:</strong>
                  <span>{selectedScene.videoPrompt.continuityNote}</span>
                </Card>
              )}
            </>
          ) : (
            <div
              style={{
                padding: '64px',
                textAlign: 'center',
                border: '1px dashed var(--border-default)',
                borderRadius: 'var(--radius-md)',
                color: 'var(--text-muted)',
              }}
            >
              <Video size={36} style={{ margin: '0 auto var(--space-sm) auto', opacity: 0.3 }} />
              <h4>Prompts not drafted yet</h4>
              <p style={{ fontSize: 'var(--text-xs)' }}>Click "Generate" on the left to obtain customized prompts for Veo, Runway, and Kling.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
export default VideoPromptStudioPage;
