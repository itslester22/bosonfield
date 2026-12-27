import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  CheckCircle2,
  Circle,
  Copy,
  Download,
  FileText,
  Film,
  Play,
} from 'lucide-react';
import { toast } from 'sonner';
import { useProjectStore } from '../store/useProjectStore';
import { useCharacterStore } from '../store/useCharacterStore';
import { useUIStore } from '../store/useUIStore';
import { downloadFile, exportToMarkdown, exportToScriptText } from '../utils/exportFormats';
import { exportProjectToFile } from '../utils/projectBackup';
import { Button } from '../components/common/Button';
import { CopyButton } from '../components/common/CopyButton';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { AnimaticModal } from '../components/studio/AnimaticModal';

type VideoPlatformKey = 'veo' | 'kling' | 'wanLtx' | 'runway' | 'general';

export const ExportPage: React.FC = () => {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();
  const { activeProject, loadProjectById } = useProjectStore();
  const { characters, loadCharacters } = useCharacterStore();
  const { setActiveProjectId, setActiveSceneIndex, setActivePage } = useUIStore();

  const [videoFilter, setVideoFilter] = useState<VideoPlatformKey>('veo');
  const [animaticOpen, setAnimaticOpen] = useState(false);

  useEffect(() => {
    if (projectId) {
      loadProjectById(projectId);
      loadCharacters();
      setActiveProjectId(projectId);
      setActivePage('export');
    }
  }, [projectId, loadProjectById, loadCharacters, setActiveProjectId, setActivePage]);

  if (!activeProject) {
    return <LoadingSpinner label="Loading export pack…" />;
  }

  const scenes = activeProject.scenes || [];
  const linkedChars = characters.filter((c) => activeProject.characterIds.includes(c.id));

  const jumpToScene = (idx: number, stepPath: string) => {
    setActiveSceneIndex(idx);
    navigate(`/project/${activeProject.id}/${stepPath}`);
  };

  const firstMissingIdx = (fn: (s: (typeof scenes)[number]) => boolean) => {
    const i = scenes.findIndex((s) => !fn(s));
    return i === -1 ? 0 : i;
  };

  const checklist = [
    {
      label: 'Story details filled',
      done: scenes.length > 0 && scenes.every((s) => Boolean(s.setting?.trim() && s.action?.trim())),
      count: `${scenes.filter((s) => s.setting?.trim() && s.action?.trim()).length}/${scenes.length}`,
      action: () => jumpToScene(firstMissingIdx((s) => Boolean(s.setting?.trim() && s.action?.trim())), 'studio'),
    },
    {
      label: 'Image prompts drafted',
      done: scenes.length > 0 && scenes.every((s) => Boolean(s.imagePrompt?.assembledPrompt?.trim())),
      count: `${scenes.filter((s) => s.imagePrompt?.assembledPrompt?.trim()).length}/${scenes.length}`,
      action: () => jumpToScene(firstMissingIdx((s) => Boolean(s.imagePrompt?.assembledPrompt?.trim())), 'images'),
    },
    {
      label: 'Scene frames pasted',
      done: scenes.length > 0 && scenes.every((s) => Boolean(s.generatedImageUrl)),
      count: `${scenes.filter((s) => s.generatedImageUrl).length}/${scenes.length}`,
      action: () => jumpToScene(firstMissingIdx((s) => Boolean(s.generatedImageUrl)), 'images'),
    },
    {
      label: 'Narration scripts written',
      done: scenes.length > 0 && scenes.every((s) => Boolean(s.script?.narration?.trim())),
      count: `${scenes.filter((s) => s.script?.narration?.trim()).length}/${scenes.length}`,
      action: () => jumpToScene(firstMissingIdx((s) => Boolean(s.script?.narration?.trim())), 'scripts'),
    },
    {
      label: 'Video motion prompts ready',
      done: scenes.length > 0 && scenes.every((s) => Boolean(s.videoPrompt?.veoPrompt?.trim() || s.videoPrompt?.klingPrompt?.trim())),
      count: `${scenes.filter((s) => s.videoPrompt?.veoPrompt?.trim() || s.videoPrompt?.klingPrompt?.trim()).length}/${scenes.length}`,
      action: () => jumpToScene(firstMissingIdx((s) => Boolean(s.videoPrompt?.veoPrompt?.trim() || s.videoPrompt?.klingPrompt?.trim())), 'video'),
    },
  ];

  const getVideoText = (s: (typeof scenes)[number], key: VideoPlatformKey) => {
    const vp = s.videoPrompt;
    if (!vp) return '';
    if (key === 'veo') return vp.veoPrompt;
    if (key === 'kling') return vp.klingPrompt;
    if (key === 'wanLtx') return vp.wanLtxPrompt || '';
    if (key === 'runway') return vp.runwayPrompt;
    return vp.generalPrompt || '';
  };

  const copyBulk = async (text: string, label: string) => {
    if (!text.trim()) {
      toast.error(`No ${label} available yet.`);
      return;
    }
    await navigator.clipboard.writeText(text);
    toast.success(`Copied all ${label}!`);
  };

  const slug = activeProject.name.toLowerCase().replace(/[^a-z0-9]+/g, '_');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h2 className="font-display" style={{ margin: '0 0 4px', fontSize: '1.4rem' }}>
            Export & Production Checklist
          </h2>
          <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-secondary)' }}>
            Click any incomplete item to jump straight to that scene and step.
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          <Button variant="secondary" size="sm" icon={<Play size={13} />} onClick={() => setAnimaticOpen(true)}>
            Animatic Preview
          </Button>
          <Button
            variant="secondary"
            size="sm"
            icon={<Download size={13} />}
            onClick={() => {
              exportProjectToFile(activeProject, linkedChars);
              toast.success('Exported .dsp project backup.');
            }}
          >
            .dsp Backup
          </Button>
          <Button
            variant="secondary"
            size="sm"
            icon={<FileText size={13} />}
            onClick={() => {
              downloadFile(exportToScriptText(activeProject), `${slug}_vo_script.txt`, 'text/plain');
              toast.success('Exported VO script.');
            }}
          >
            VO Script (.txt)
          </Button>
          <Button
            variant="primary"
            size="sm"
            icon={<Download size={13} />}
            onClick={() => {
              downloadFile(exportToMarkdown(activeProject, characters), `${slug}_storyboard.md`, 'text/markdown');
              toast.success('Exported Markdown storyboard.');
            }}
          >
            Markdown Pack
          </Button>
        </div>
      </div>

      <div className="studio-split-grid">
        {/* Left: Clickable Checklist & Bulk Copy */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div className="bf-panel" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <h3 className="font-display" style={{ margin: '0 0 4px', fontSize: '1rem' }}>
              Readiness Checklist
            </h3>
            {checklist.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={item.action}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                  width: '100%',
                  padding: '9px 11px',
                  borderRadius: '8px',
                  border: '1px solid var(--border-subtle)',
                  backgroundColor: 'var(--bg-primary)',
                  color: item.done ? 'var(--text-primary)' : 'var(--text-secondary)',
                  cursor: 'pointer',
                  textAlign: 'left',
                  fontSize: '13px',
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                  {item.done ? (
                    <CheckCircle2 size={15} style={{ color: 'var(--accent-success)' }} />
                  ) : (
                    <Circle size={15} style={{ color: 'var(--text-muted)' }} />
                  )}
                  {item.label}
                </span>
                <span className="font-mono" style={{ fontSize: '11.5px', color: item.done ? 'var(--accent-success)' : 'var(--accent-primary)' }}>
                  {item.count}
                </span>
              </button>
            ))}
          </div>

          <div className="bf-panel" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <h3 className="font-display" style={{ margin: 0, fontSize: '1rem' }}>
              Bulk Copy
            </h3>
            <Button
              variant="secondary"
              size="sm"
              fullWidth
              icon={<Copy size={13} />}
              onClick={() =>
                copyBulk(
                  scenes
                    .filter((s) => s.imagePrompt?.assembledPrompt)
                    .map((s) => `[Scene ${s.sceneNumber}: ${s.title}]\n${s.imagePrompt!.assembledPrompt}`)
                    .join('\n\n'),
                  'image prompts'
                )
              }
            >
              Copy All Image Prompts
            </Button>
            <Button
              variant="secondary"
              size="sm"
              fullWidth
              icon={<Copy size={13} />}
              onClick={() =>
                copyBulk(
                  scenes.map((s) => s.script?.narration || '').filter(Boolean).join(' '),
                  'voiceover lines'
                )
              }
            >
              Copy All Voiceover Lines
            </Button>

            <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: '10px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
                {(
                  [
                    { k: 'veo', l: 'Veo 3' },
                    { k: 'kling', l: 'Kling' },
                    { k: 'wanLtx', l: 'Wan/LTX' },
                    { k: 'runway', l: 'Runway' },
                    { k: 'general', l: 'Universal' },
                  ] as const
                ).map(({ k, l }) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setVideoFilter(k)}
                    className={`bf-pill ${videoFilter === k ? 'bf-pill-amber' : ''}`}
                    style={{ cursor: 'pointer' }}
                  >
                    {l}
                  </button>
                ))}
              </div>
              <Button
                variant="primary"
                size="sm"
                fullWidth
                icon={<Copy size={13} />}
                onClick={() =>
                  copyBulk(
                    scenes
                      .map((s) => {
                        const t = getVideoText(s, videoFilter);
                        return t ? `[Scene ${s.sceneNumber}: ${s.title}]\n${t}` : '';
                      })
                      .filter(Boolean)
                      .join('\n\n'),
                    `${videoFilter} video prompts`
                  )
                }
              >
                Copy All {videoFilter === 'wanLtx' ? 'Wan/LTX' : videoFilter.toUpperCase()} Prompts
              </Button>
            </div>
          </div>
        </div>

        {/* Right: Scene Bundle Preview */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {scenes.map((s, idx) => (
            <div key={s.id} className="bf-panel" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  {s.generatedImageUrl ? (
                    <img src={s.generatedImageUrl} alt={s.title} style={{ width: '40px', height: '48px', borderRadius: '6px', objectFit: 'cover', border: '1px solid var(--border-default)' }} />
                  ) : (
                    <div style={{ width: '40px', height: '48px', borderRadius: '6px', background: 'var(--bg-primary)', border: '1px dashed var(--border-default)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>
                      <Film size={14} />
                    </div>
                  )}
                  <div>
                    <div style={{ fontSize: '13.5px', fontWeight: 600 }}>
                      Scene {s.sceneNumber}: {s.title}
                    </div>
                    <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                      {String(s.storyBeat).replace(/_/g, ' ')} · {s.duration}s
                    </div>
                  </div>
                </div>
                <Button variant="ghost" size="sm" onClick={() => jumpToScene(idx, 'studio')} style={{ border: '1px solid var(--border-default)' }}>
                  Open in Studio
                </Button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '12px' }}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '3px' }}>
                    <span style={{ color: 'var(--accent-primary)', fontWeight: 600 }}>Image Prompt</span>
                    <CopyButton text={s.imagePrompt?.assembledPrompt || ''} label={`Scene ${s.sceneNumber} Image`} size="sm" />
                  </div>
                  <div className="font-mono" style={{ padding: '8px 10px', borderRadius: '6px', background: 'var(--bg-primary)', color: s.imagePrompt?.assembledPrompt ? 'var(--text-primary)' : 'var(--text-muted)' }}>
                    {s.imagePrompt?.assembledPrompt || 'Not generated yet.'}
                  </div>
                </div>

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '3px' }}>
                    <span style={{ color: 'var(--accent-success)', fontWeight: 600 }}>Voiceover Script</span>
                    <CopyButton text={s.script?.narration || ''} label={`Scene ${s.sceneNumber} Script`} size="sm" />
                  </div>
                  <div style={{ padding: '8px 10px', borderRadius: '6px', background: 'var(--bg-primary)', color: s.script?.narration ? 'var(--text-primary)' : 'var(--text-muted)' }}>
                    {s.script?.narration || 'Not written yet.'}
                  </div>
                </div>

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '3px' }}>
                    <span style={{ color: 'var(--accent-secondary)', fontWeight: 600 }}>
                      Video Prompt ({videoFilter === 'wanLtx' ? 'Wan/LTX' : videoFilter.toUpperCase()})
                    </span>
                    <CopyButton text={getVideoText(s, videoFilter)} label={`Scene ${s.sceneNumber} Video`} size="sm" />
                  </div>
                  <div className="font-mono" style={{ padding: '8px 10px', borderRadius: '6px', background: 'var(--bg-primary)', color: getVideoText(s, videoFilter) ? 'var(--text-primary)' : 'var(--text-muted)' }}>
                    {getVideoText(s, videoFilter) || 'Not generated yet.'}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <AnimaticModal
        isOpen={animaticOpen}
        onClose={() => setAnimaticOpen(false)}
        project={activeProject}
      />
    </div>
  );
};

export default ExportPage;
