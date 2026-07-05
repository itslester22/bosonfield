import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useProjectStore } from '../store/useProjectStore';
import { useCharacterStore } from '../store/useCharacterStore';
import { useUIStore } from '../store/useUIStore';
import { Card } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { Badge } from '../components/common/Badge';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { CopyButton } from '../components/common/CopyButton';
import { Download, FileText, CheckCircle2, Circle, Copy, Sparkles, ExternalLink } from 'lucide-react';
import { toast } from 'sonner';
import { exportToMarkdown, exportToScriptText, downloadFile } from '../utils/exportFormats';

export const ExportPage: React.FC = () => {
  const { projectId } = useParams<{ projectId: string }>();
  const { activeProject, loadProjectById } = useProjectStore();
  const { characters, loadCharacters } = useCharacterStore();
  const { setActiveProjectId, setActivePage } = useUIStore();

  const [activePlatformFilter, setActivePlatformFilter] = useState<'veo' | 'runway' | 'kling'>('veo');

  useEffect(() => {
    if (projectId) {
      loadProjectById(projectId);
      loadCharacters();
      setActiveProjectId(projectId);
      setActivePage('export');
    }
  }, [projectId, loadProjectById, loadCharacters, setActiveProjectId, setActivePage]);

  if (!activeProject) {
    return <LoadingSpinner label="Loading export dashboard..." />;
  }

  const scenes = activeProject.scenes || [];

  // Calculate completion indicators
  const isIdeaDone = !!activeProject.idea;
  const isStoryboardDone = scenes.length > 0 && scenes.every((s) => s.description.trim().length > 0);
  const isImagePromptsDone = scenes.length > 0 && scenes.every((s) => !!s.imagePrompt);
  const isScriptsDone = scenes.length > 0 && scenes.every((s) => !!s.script);
  const isVideoPromptsDone = scenes.length > 0 && scenes.every((s) => !!s.videoPrompt);
  const isImagesUploaded = scenes.length > 0 && scenes.every((s) => !!s.generatedImageUrl);

  const checklist = [
    { label: 'Concept Idea Generated', done: isIdeaDone },
    { label: 'popcorn Storyboard Detailed', done: isStoryboardDone },
    { label: 'Image Prompts Prepared', done: isImagePromptsDone },
    { label: 'Narration Scripts Written', done: isScriptsDone },
    { label: 'Video Prompts Prepared', done: isVideoPromptsDone },
    { label: 'Scene Images Rendered/Uploaded', done: isImagesUploaded },
  ];

  const handleExportMarkdown = () => {
    const content = exportToMarkdown(activeProject, characters);
    const filename = `${activeProject.name.toLowerCase().replace(/[^a-z0-9]/g, '_')}_storyboard.md`;
    downloadFile(content, filename, 'text/markdown');
    toast.success('Storyboard exported as Markdown!');
  };

  const handleExportJSON = () => {
    const content = JSON.stringify(activeProject, null, 2);
    const filename = `${activeProject.name.toLowerCase().replace(/[^a-z0-9]/g, '_')}_project.json`;
    downloadFile(content, filename, 'application/json');
    toast.success('Project data exported as JSON!');
  };

  const handleExportTTS = () => {
    const content = exportToScriptText(activeProject);
    const filename = `${activeProject.name.toLowerCase().replace(/[^a-z0-9]/g, '_')}_tts_script.txt`;
    downloadFile(content, filename, 'text/plain');
    toast.success('TTS voiceover script exported!');
  };

  const handleCopyAllImagePrompts = () => {
    const text = scenes
      .map((s) => `[Scene ${s.sceneNumber}]\n${s.imagePrompt?.assembledPrompt || ''}`)
      .filter(Boolean)
      .join('\n\n');
    navigator.clipboard.writeText(text);
    toast.success('Copied all image prompts!');
  };

  const handleCopyAllScripts = () => {
    const text = scenes
      .map((s) => s.script?.narration || '')
      .filter(Boolean)
      .join(' ');
    navigator.clipboard.writeText(text);
    toast.success('Copied all scene narrations merged!');
  };

  const handleCopyAllVideoPrompts = () => {
    const text = scenes
      .map((s) => {
        const vp = s.videoPrompt;
        if (!vp) return '';
        const prompt = activePlatformFilter === 'veo' ? vp.veoPrompt : (activePlatformFilter === 'runway' ? vp.runwayPrompt : vp.klingPrompt);
        return `[Scene ${s.sceneNumber}]\n${prompt}`;
      })
      .filter(Boolean)
      .join('\n\n');
    navigator.clipboard.writeText(text);
    toast.success(`Copied all ${activePlatformFilter.toUpperCase()} video prompts!`);
  };

  return (
    <div className="animate-fade-in flex flex-col gap-lg w-full" style={{ paddingBottom: 'var(--space-2xl)' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-subtle)', paddingBottom: 'var(--space-md)' }}>
        <div>
          <h2 style={{ fontSize: 'var(--text-xl)' }}>📤 Export & Workflow Dashboard</h2>
          <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>
            Review production progress, copy scene prompts, compile narration files, and download final Markdown storyboards.
          </span>
        </div>
        
        <div style={{ display: 'flex', gap: 'var(--space-sm)' }}>
          <Button variant="secondary" onClick={handleExportJSON} icon={<Download size={14} style={{ marginRight: '4px' }} />}>
            JSON Data
          </Button>
          <Button variant="secondary" onClick={handleExportTTS} icon={<FileText size={14} style={{ marginRight: '4px' }} />}>
            TTS Script
          </Button>
          <Button variant="primary" onClick={handleExportMarkdown} icon={<Download size={14} style={{ marginRight: '4px' }} />}>
            Markdown Storyboard
          </Button>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 2.5fr', gap: 'var(--space-xl)', alignItems: 'flex-start' }}>
        {/* Left Side Checklist */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-md)' }}>
          <h3>Workflow Checklist</h3>
          <Card style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-sm)' }}>
            {checklist.map((item, idx) => (
              <div
                key={idx}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 'var(--space-sm)',
                  fontSize: 'var(--text-xs)',
                  color: item.done ? 'var(--text-primary)' : 'var(--text-secondary)',
                }}
              >
                {item.done ? (
                  <CheckCircle2 size={16} style={{ color: 'var(--accent-success)', flexShrink: 0 }} />
                ) : (
                  <Circle size={16} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                )}
                <span style={{ textDecoration: item.done ? 'none' : 'none' }}>{item.label}</span>
              </div>
            ))}
          </Card>

          <h3>Bulk Copy Actions</h3>
          <Card style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-sm)' }}>
            <Button size="sm" onClick={handleCopyAllImagePrompts} icon={<Copy size={12} style={{ marginRight: '4px' }} />}>
              Copy All Image Prompts
            </Button>
            <Button size="sm" onClick={handleCopyAllScripts} icon={<Copy size={12} style={{ marginRight: '4px' }} />}>
              Copy All Voiceover Lines
            </Button>

            <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 'var(--space-sm)', display: 'flex', flexDirection: 'column', gap: 'var(--space-xs)' }}>
              <div style={{ display: 'flex', gap: '4px', marginBottom: 'var(--space-xs)' }}>
                {['veo', 'runway', 'kling'].map((plat) => (
                  <button
                    key={plat}
                    onClick={() => setActivePlatformFilter(plat as any)}
                    style={{
                      flex: 1,
                      padding: '4px',
                      fontSize: '9px',
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      borderRadius: 'var(--radius-sm)',
                      backgroundColor: activePlatformFilter === plat ? 'var(--accent-primary)' : 'var(--bg-tertiary)',
                      color: activePlatformFilter === plat ? '#ffffff' : 'var(--text-secondary)',
                      cursor: 'pointer',
                    }}
                  >
                    {plat}
                  </button>
                ))}
              </div>
              <Button size="sm" onClick={handleCopyAllVideoPrompts} icon={<Copy size={12} style={{ marginRight: '4px' }} />}>
                Copy All {activePlatformFilter.toUpperCase()} Video Prompts
              </Button>
            </div>
          </Card>
        </div>

        {/* Right Side: Per-Scene Export Cards */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-md)' }}>
          <h3>Storyboard Scene Bundle</h3>
          {scenes.map((s) => (
            <Card
              key={s.id}
              hoverable={false}
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 'var(--space-sm)',
                padding: 'var(--space-lg)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-subtle)', paddingBottom: 'var(--space-sm)' }}>
                <h4 style={{ fontSize: 'var(--text-sm)', fontWeight: 600 }}>
                  Scene {s.sceneNumber}: {s.title} ({s.storyBeat.toUpperCase()})
                </h4>
                <Badge variant={s.generatedImageUrl ? 'success' : 'secondary'}>
                  {s.generatedImageUrl ? 'image loaded' : 'no image'}
                </Badge>
              </div>

              {/* Sub grid dividing Prompts */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-sm)' }}>
                {/* Image prompt row */}
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2px' }}>
                    <span style={{ fontSize: '10px', fontWeight: 600, color: 'var(--accent-primary)', textTransform: 'uppercase' }}>Image Prompt:</span>
                    <CopyButton text={s.imagePrompt?.assembledPrompt || ''} label={`Scene ${s.sceneNumber} Image Prompt`} size="sm" />
                  </div>
                  <div
                    style={{
                      padding: '8px 12px',
                      backgroundColor: 'var(--bg-primary)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: 'var(--radius-sm)',
                      fontSize: 'var(--text-xs)',
                      fontFamily: 'var(--font-mono)',
                    }}
                  >
                    {s.imagePrompt?.assembledPrompt || 'No image prompt drafted yet.'}
                  </div>
                </div>

                {/* Script row */}
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2px' }}>
                    <span style={{ fontSize: '10px', fontWeight: 600, color: 'var(--accent-success)', textTransform: 'uppercase' }}>
                      Script Narration ({s.script?.estimatedDuration.toFixed(1) || 0}s):
                    </span>
                    <CopyButton text={s.script?.narration || ''} label={`Scene ${s.sceneNumber} Narration`} size="sm" />
                  </div>
                  <div
                    style={{
                      padding: '8px 12px',
                      backgroundColor: 'var(--bg-primary)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: 'var(--radius-sm)',
                      fontSize: 'var(--text-xs)',
                      fontFamily: 'var(--font-mono)',
                    }}
                  >
                    {s.script ? `"${s.script.narration}" (SFX: ${s.script.soundEffects.join(', ') || 'none'})` : 'No dialogue script written yet.'}
                  </div>
                </div>

                {/* Video prompt row */}
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2px' }}>
                    <span style={{ fontSize: '10px', fontWeight: 600, color: 'var(--accent-secondary)', textTransform: 'uppercase' }}>
                      Video prompt (Veo/Runway/Kling):
                    </span>
                    <div style={{ display: 'flex', gap: '4px' }}>
                      <CopyButton text={s.videoPrompt?.veoPrompt || ''} label={`Scene ${s.sceneNumber} Veo Prompt`} size="sm" />
                      <CopyButton text={s.videoPrompt?.runwayPrompt || ''} label={`Scene ${s.sceneNumber} Runway Prompt`} size="sm" />
                      <CopyButton text={s.videoPrompt?.klingPrompt || ''} label={`Scene ${s.sceneNumber} Kling Prompt`} size="sm" />
                    </div>
                  </div>
                  <div
                    style={{
                      padding: '8px 12px',
                      backgroundColor: 'var(--bg-primary)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: 'var(--radius-sm)',
                      fontSize: 'var(--text-xs)',
                      fontFamily: 'var(--font-mono)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '4px',
                    }}
                  >
                    {s.videoPrompt ? (
                      <>
                        <div><strong>Veo:</strong> {s.videoPrompt.veoPrompt}</div>
                        <div style={{ borderTop: '1px dashed var(--border-subtle)', paddingTop: '4px' }}><strong>Runway:</strong> {s.videoPrompt.runwayPrompt}</div>
                        <div style={{ borderTop: '1px dashed var(--border-subtle)', paddingTop: '4px' }}><strong>Kling:</strong> {s.videoPrompt.klingPrompt}</div>
                      </>
                    ) : (
                      'No video generation prompts prepared yet.'
                    )}
                  </div>
                </div>
              </div>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
};
export default ExportPage;
