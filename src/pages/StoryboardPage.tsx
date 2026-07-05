import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useProjectStore } from '../store/useProjectStore';
import { useCharacterStore } from '../store/useCharacterStore';
import { useUIStore } from '../store/useUIStore';
import { usePresetStore } from '../store/usePresetStore';
import { Card } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { Input } from '../components/common/Input';
import { TextArea } from '../components/common/TextArea';
import { Select } from '../components/common/Select';
import { Badge } from '../components/common/Badge';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { Film, Sparkles, ChevronLeft, ChevronRight, CheckCircle2, ShieldAlert, ArrowLeftRight, Check } from 'lucide-react';
import { toast } from 'sonner';
import { aiClient } from '../api/client';
import { Scene, StoryBeat } from '../types/scene';

export const StoryboardPage: React.FC = () => {
  const { projectId } = useParams<{ projectId: string }>();
  const { activeProject, loadProjectById, updateScene, reorderScenes, updateProject } = useProjectStore();
  const { characters, loadCharacters } = useCharacterStore();
  const { activeSceneIndex, setActiveSceneIndex, setActiveProjectId, setActivePage } = useUIStore();
  const { shotTypes, cameraMovements, lightingPresets } = usePresetStore();
  const navigate = useNavigate();

  const [isGenerating, setIsGenerating] = useState(false);
  const [isCheckingContinuity, setIsCheckingContinuity] = useState(false);
  const [continuityResults, setContinuityResults] = useState<{ issues: string[]; suggestions: string[] } | null>(null);

  useEffect(() => {
    if (projectId) {
      loadProjectById(projectId);
      loadCharacters();
      setActiveProjectId(projectId);
      setActivePage('storyboard');
    }
  }, [projectId, loadProjectById, loadCharacters, setActiveProjectId, setActivePage]);

  if (!activeProject) {
    return <LoadingSpinner label="Loading project storyboard..." />;
  }

  const scenes = activeProject.scenes || [];
  const selectedScene = scenes[activeSceneIndex] || scenes[0];

  const handleSelectScene = (idx: number) => {
    if (idx >= 0 && idx < scenes.length) {
      setActiveSceneIndex(idx);
    }
  };

  // Generate default / auto storyboard scenes
  const handleAutoGenerateStoryboard = async () => {
    if (!activeProject.description) {
      toast.error('Project concept/description is empty. Set one in Settings or Dashboard.');
      return;
    }

    setIsGenerating(true);
    toast.loading('AI Director is writing 6 continuous story beats...');

    const character = characters.find((c) => activeProject.characterIds.includes(c.id));
    const charSnippet = character ? `${character.name} (@${character.alias}): ${character.promptSnippet}` : '';

    try {
      const ideaMock = {
        title: activeProject.name,
        concept: activeProject.description,
        hookLine: '',
        hookScore: 10,
        targetEmotion: '',
        scenes_preview: [],
      };

      const generatedScenes = await aiClient.generateStoryboard(ideaMock, charSnippet);

      const updatedScenes: Scene[] = activeProject.scenes.map((s, idx) => {
        const incoming = generatedScenes.find((gs) => gs.sceneNumber === idx + 1) || {};
        return {
          ...s,
          title: incoming.title || s.title,
          description: incoming.description || '',
          setting: incoming.setting || '',
          action: incoming.action || '',
          mood: incoming.mood || '',
          camera: {
            ...s.camera,
            ...(incoming.camera || {}),
          },
          lighting: {
            ...s.lighting,
            ...(incoming.lighting || {}),
          },
        };
      });

      await updateProject(activeProject.id, {
        scenes: updatedScenes,
      });

      toast.dismiss();
      toast.success('Generated 6 story scenes successfully!');
    } catch (err: any) {
      toast.dismiss();
      console.error(err);
      toast.error('Failed to auto-generate storyboard.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleUpdateField = async (field: keyof Scene, value: any) => {
    if (!selectedScene) return;
    await updateScene(activeProject.id, selectedScene.id, { [field]: value });
  };

  const handleUpdateCamera = async (field: string, value: any) => {
    if (!selectedScene) return;
    const nextCam = { ...selectedScene.camera, [field]: value };
    await updateScene(activeProject.id, selectedScene.id, { camera: nextCam });
  };

  const handleMoveScene = async (direction: 'left' | 'right') => {
    if (!selectedScene) return;
    const currentIdx = activeSceneIndex;
    const targetIdx = direction === 'left' ? currentIdx - 1 : currentIdx + 1;
    
    if (targetIdx < 0 || targetIdx >= scenes.length) return;

    const nextScenes = [...scenes];
    // Swap scenes
    const temp = nextScenes[currentIdx];
    nextScenes[currentIdx] = nextScenes[targetIdx];
    nextScenes[targetIdx] = temp;

    await reorderScenes(activeProject.id, nextScenes);
    setActiveSceneIndex(targetIdx);
    toast.success('Scene order updated!');
  };

  const handleCheckContinuity = async () => {
    setIsCheckingContinuity(true);
    setContinuityResults(null);
    toast.loading('Analyzing scene pacing and continuity...');

    const promptMessage = `
Analyze the narrative flow, visual setting continuity, and pacing of these 6 scenes:
${scenes.map((s) => `Scene ${s.sceneNumber} (${s.storyBeat}): Setting="${s.setting}", Action="${s.action}", Mood="${s.mood}"`).join('\n')}

Identify any issues and provide suggestions. Respond in this exact JSON format:
{
  "issues": ["list of logical, visual, or pacing issues found"],
  "suggestions": ["list of structural scene adjustments or suggestions"]
}
`;

    try {
      const response = await aiClient.chat([
        { role: 'system', content: 'You are a veteran script continuity supervisor.' },
        { role: 'user', content: promptMessage }
      ], 0.5);

      // Clean response JSON
      let cleaned = response.trim();
      if (cleaned.startsWith('```')) {
        const end = cleaned.lastIndexOf('```');
        const start = cleaned.indexOf('\n');
        cleaned = cleaned.substring(start + 1, end).trim();
      }
      const startBrace = cleaned.indexOf('{');
      const endBrace = cleaned.lastIndexOf('}');
      if (startBrace !== -1 && endBrace !== -1) {
        cleaned = cleaned.substring(startBrace, endBrace + 1);
      }

      const res = JSON.parse(cleaned);
      setContinuityResults(res);
      toast.dismiss();
      toast.success('Continuity check complete!');
    } catch (err: any) {
      toast.dismiss();
      console.error(err);
      toast.error('Failed to parse continuity results.');
    } finally {
      setIsCheckingContinuity(false);
    }
  };

  // Check if current storyboard is empty
  const isStoryboardEmpty = scenes.every((s) => !s.description && !s.setting);

  const storyBeatsOrder = ['hook', 'setup', 'rising_action', 'climax', 'resolution', 'ending'];
  const storyBeatLabels = ['Hook 🪝', 'Setup 📖', 'Rising Action 📈', 'Climax 💥', 'Resolution 📉', 'Ending 🏁'];

  return (
    <div className="animate-fade-in flex flex-col gap-lg w-full" style={{ paddingBottom: 'var(--space-2xl)' }}>
      {/* Storyboard timeline banner */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h2 style={{ fontSize: 'var(--text-xl)' }}>🎬 Storyboard: {activeProject.name}</h2>
          <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>
            Map out your 6 scenes. Use Auto-mode to outline from concept or edit details manually.
          </span>
        </div>
        
        <div style={{ display: 'flex', gap: 'var(--space-sm)' }}>
          <Button variant="secondary" onClick={handleCheckContinuity} disabled={isCheckingContinuity}>
            <ArrowLeftRight size={14} style={{ marginRight: '6px' }} />
            Check Continuity
          </Button>
          
          <Button variant="primary" onClick={handleAutoGenerateStoryboard} disabled={isGenerating}>
            <Sparkles size={14} style={{ marginRight: '6px' }} />
            Auto Outline Scenes
          </Button>
        </div>
      </div>

      {/* Story Arc Progress Line */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          backgroundColor: 'var(--bg-secondary)',
          padding: 'var(--space-sm) var(--space-md)',
          borderRadius: 'var(--radius-sm)',
          border: '1px solid var(--border-subtle)',
        }}
      >
        {scenes.map((s, idx) => {
          const isActive = idx === activeSceneIndex;
          const isDone = s.description.trim().length > 0;
          return (
            <div
              key={s.id}
              onClick={() => handleSelectScene(idx)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                cursor: 'pointer',
                opacity: isActive ? 1 : 0.6,
                color: isActive ? 'var(--accent-primary)' : 'var(--text-secondary)',
                transition: 'opacity var(--duration-fast)',
              }}
            >
              <div
                style={{
                  width: '20px',
                  height: '20px',
                  borderRadius: '50%',
                  backgroundColor: isActive ? 'var(--accent-primary)' : (isDone ? 'var(--bg-active)' : 'transparent'),
                  border: `2px solid ${isActive ? 'var(--accent-primary)' : 'var(--border-default)'}`,
                  color: isActive ? 'white' : (isDone ? 'var(--accent-success)' : 'var(--text-muted)'),
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '9px',
                  fontWeight: 700,
                }}
              >
                {isDone && !isActive ? <Check size={10} /> : idx + 1}
              </div>
              <span style={{ fontSize: 'var(--text-xs)', fontWeight: isActive ? 700 : 500 }}>
                {storyBeatLabels[storyBeatsOrder.indexOf(s.storyBeat)] || s.storyBeat}
              </span>
            </div>
          );
        })}
      </div>

      {/* Timeline scrollable row */}
      <div
        style={{
          display: 'flex',
          gap: 'var(--space-md)',
          overflowX: 'auto',
          paddingBottom: 'var(--space-sm)',
        }}
      >
        {scenes.map((s, idx) => {
          const isActive = idx === activeSceneIndex;
          const hasImage = !!s.generatedImageUrl;
          return (
            <Card
              key={s.id}
              active={isActive}
              onClick={() => handleSelectScene(idx)}
              style={{
                width: '180px',
                flexShrink: 0,
                display: 'flex',
                flexDirection: 'column',
                gap: 'var(--space-xs)',
                padding: 'var(--space-md)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontSize: 'var(--text-xs)' }}>Scene {s.sceneNumber}</strong>
                <Badge variant={s.description ? 'success' : 'secondary'}>
                  {s.description ? 'filled' : 'empty'}
                </Badge>
              </div>

              {/* Aspect Ratio Box (renders uploaded scene image or standard camera outline icon) */}
              <div
                style={{
                  aspectRatio: activeProject.platform === 'youtube' ? '16/9' : '9/16',
                  width: '100%',
                  backgroundColor: 'var(--bg-primary)',
                  borderRadius: 'var(--radius-sm)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  border: '1px solid var(--border-subtle)',
                  overflow: 'hidden',
                }}
              >
                {s.generatedImageUrl ? (
                  <img
                    src={s.generatedImageUrl}
                    alt={`scene ${s.sceneNumber}`}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                ) : (
                  <Film size={24} style={{ color: 'var(--text-muted)', opacity: 0.3 }} />
                )}
              </div>

              <span
                style={{
                  fontSize: '11px',
                  fontWeight: 600,
                  color: 'var(--text-muted)',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {s.title}
              </span>
              
              <span
                style={{
                  fontSize: '10px',
                  color: 'var(--text-muted)',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  display: '-webkit-box',
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: 'vertical',
                  lineHeight: 1.3,
                  height: '26px',
                }}
              >
                {s.description || 'No description...'}
              </span>
            </Card>
          );
        })}
      </div>

      {/* Editor Panels */}
      {selectedScene && (
        <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 'var(--space-xl)', alignItems: 'flex-start' }}>
          {/* Main Edit Form */}
          <Card style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-md)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-subtle)', paddingBottom: 'var(--space-sm)' }}>
              <h3 style={{ fontSize: 'var(--text-base)' }}>Scene {selectedScene.sceneNumber}: Details</h3>
              
              <div style={{ display: 'flex', gap: '4px' }}>
                <Button size="sm" onClick={() => handleMoveScene('left')} disabled={activeSceneIndex === 0}>
                  <ChevronLeft size={12} />
                  Move Left
                </Button>
                <Button size="sm" onClick={() => handleMoveScene('right')} disabled={activeSceneIndex === scenes.length - 1}>
                  Move Right
                  <ChevronRight size={12} />
                </Button>
              </div>
            </div>

            <Input
              label="Scene Title"
              value={selectedScene.title}
              onChange={(e) => handleUpdateField('title', e.target.value)}
            />

            <TextArea
              label="Overall Scene Description / Narrative"
              placeholder="Describe what occurs in this scene chronologically..."
              value={selectedScene.description}
              onChange={(e) => handleUpdateField('description', e.target.value)}
              rows={3}
            />

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-md)' }}>
              <Input
                label="Environment Setting"
                placeholder="e.g. Cobwebbed dark dungeon stone hall"
                value={selectedScene.setting}
                onChange={(e) => handleUpdateField('setting', e.target.value)}
              />
              <Input
                label="Character Action"
                placeholder="e.g. Sir Edward unsheathes glowing sword"
                value={selectedScene.action}
                onChange={(e) => handleUpdateField('action', e.target.value)}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-md)' }}>
              <Input
                label="Atmosphere Mood"
                placeholder="e.g. eerie, suspenseful, epic"
                value={selectedScene.mood}
                onChange={(e) => handleUpdateField('mood', e.target.value)}
              />
              <Input
                label="Scene Duration (seconds)"
                type="number"
                value={selectedScene.duration}
                onChange={(e) => handleUpdateField('duration', parseInt(e.target.value) || 10)}
              />
            </div>
            
            <TextArea
              label="Scene Notes / Director Cues"
              placeholder="Freeform notes for voiceover, pacing, or video generator focus..."
              value={selectedScene.notes}
              onChange={(e) => handleUpdateField('notes', e.target.value)}
              rows={2}
            />
          </Card>

          {/* Quick Camera Preset Override Sidebar */}
          <div className="flex flex-col gap-md">
            <Card style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-sm)' }}>
              <h3 style={{ fontSize: 'var(--text-base)', borderBottom: '1px solid var(--border-subtle)', paddingBottom: 'var(--space-sm)' }}>
                Cinematography Preset
              </h3>
              
              <Select
                label="Shot Framing Type"
                value={selectedScene.camera.shotType}
                onChange={(e) => handleUpdateCamera('shotType', e.target.value)}
                options={shotTypes.map((st) => ({ value: st.id.toUpperCase(), label: `${st.abbr ? `[${st.abbr}] ` : ''}${st.label}` }))}
              />

              <Select
                label="Camera Angle"
                value={selectedScene.camera.angle}
                onChange={(e) => handleUpdateCamera('angle', e.target.value)}
                options={[
                  { value: 'eye_level', label: 'Eye Level' },
                  { value: 'low', label: 'Low Angle (Heroic)' },
                  { value: 'high', label: 'High Angle (Vulnerable)' },
                  { value: 'birds_eye', label: "Bird's Eye Overhead" },
                  { value: 'dutch', label: 'Dutch Tilt Angle' },
                ]}
              />

              <Select
                label="Camera Movement"
                value={selectedScene.camera.movement}
                onChange={(e) => handleUpdateCamera('movement', e.target.value)}
                options={cameraMovements.map((cm) => ({ value: cm.id, label: cm.label }))}
              />
            </Card>

            {/* Upload final scene thumbnail */}
            <Card style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-sm)' }}>
              <h3 style={{ fontSize: 'var(--text-base)', borderBottom: '1px solid var(--border-subtle)', paddingBottom: 'var(--space-sm)' }}>
                Generated Scene Image
              </h3>
              <p style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                Once you generate the image using the prompt generated in the next step, upload it here to preview continuity.
              </p>
              
              {selectedScene.generatedImageUrl ? (
                <div style={{ position: 'relative' }}>
                  <img
                    src={selectedScene.generatedImageUrl}
                    alt="Scene preview"
                    style={{ width: '100%', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}
                  />
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => handleUpdateField('generatedImageUrl', null)}
                    style={{ position: 'absolute', top: '8px', right: '8px' }}
                  >
                    Remove
                  </Button>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-xs)' }}>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        const reader = new FileReader();
                        reader.onloadend = () => {
                          handleUpdateField('generatedImageUrl', reader.result as string);
                          toast.success('Scene image updated!');
                        };
                        reader.readAsDataURL(file);
                      }
                    }}
                    style={{ fontSize: 'var(--text-xs)' }}
                  />
                </div>
              )}
            </Card>
          </div>
        </div>
      )}

      {/* Continuity Check Results Drawer */}
      {continuityResults && (
        <Card style={{ borderLeft: '4px solid var(--accent-warning)', display: 'flex', flexDirection: 'column', gap: 'var(--space-sm)' }}>
          <h4 style={{ display: 'flex', alignItems: 'center', gap: '6px', margin: 0 }}>
            <ShieldAlert size={18} style={{ color: 'var(--accent-warning)' }} />
            Continuity Assessment Results
          </h4>
          
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-lg)' }}>
            <div>
              <strong style={{ fontSize: 'var(--text-xs)', color: 'var(--accent-danger)', display: 'block', marginBottom: 'var(--space-xs)' }}>Issues Identified:</strong>
              {continuityResults.issues.length === 0 ? (
                <span style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)' }}>No continuity issues detected. Flow looks clean!</span>
              ) : (
                <ul style={{ listStyleType: 'disc', paddingLeft: 'var(--space-md)', fontSize: 'var(--text-xs)', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  {continuityResults.issues.map((issue, idx) => <li key={idx} style={{ color: 'var(--text-secondary)' }}>{issue}</li>)}
                </ul>
              )}
            </div>

            <div>
              <strong style={{ fontSize: 'var(--text-xs)', color: 'var(--accent-success)', display: 'block', marginBottom: 'var(--space-xs)' }}>Recommended Suggestions:</strong>
              {continuityResults.suggestions.length === 0 ? (
                <span style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)' }}>No suggestions needed.</span>
              ) : (
                <ul style={{ listStyleType: 'disc', paddingLeft: 'var(--space-md)', fontSize: 'var(--text-xs)', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  {continuityResults.suggestions.map((sug, idx) => <li key={idx} style={{ color: 'var(--text-secondary)' }}>{sug}</li>)}
                </ul>
              )}
            </div>
          </div>
          
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 'var(--space-xs)' }}>
            <Button size="sm" onClick={() => setContinuityResults(null)}>Dismiss</Button>
          </div>
        </Card>
      )}
    </div>
  );
};
export default StoryboardPage;
