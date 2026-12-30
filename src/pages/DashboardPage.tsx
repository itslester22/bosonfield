import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ChevronDown,
  Copy,
  Download,
  ExternalLink,
  Film,
  KeyRound,
  Lightbulb,
  Plus,
  Search,
  Trash2,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { useProjectStore } from '../store/useProjectStore';
import { useCharacterStore } from '../store/useCharacterStore';
import { useSettingsStore } from '../store/useSettingsStore';
import { useUIStore } from '../store/useUIStore';
import { Platform } from '../types/settings';
import { ASPECT_RATIOS } from '../data/aspectRatios';
import { exportProjectToFile, parseBackupFile } from '../utils/projectBackup';
import { db } from '../db/database';
import { Button } from '../components/common/Button';
import { Modal } from '../components/common/Modal';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { LoadingSpinner } from '../components/common/LoadingSpinner';

const ONBOARDING_DISMISSED_KEY = 'bosonfield_onboarding_dismissed';

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    projects,
    isLoading,
    loadProjects,
    addProject,
    deleteProject,
    duplicateProject,
    setActiveProject,
  } = useProjectStore();
  const { characters, loadCharacters } = useCharacterStore();
  const { getActiveProvider } = useSettingsStore();
  const { setActiveProjectId, setActivePage } = useUIStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);
  const [bannerDismissed, setBannerDismissed] = useState(
    () => typeof localStorage !== 'undefined' && localStorage.getItem(ONBOARDING_DISMISSED_KEY) === '1'
  );
  const importInputRef = useRef<HTMLInputElement>(null);

  // New project form (1-step modal with optional collapsible details)
  const [projName, setProjName] = useState('');
  const [projDesc, setProjDesc] = useState('');
  const [projPlatform, setProjPlatform] = useState<Platform>('youtube_shorts');
  const [projRatio, setProjRatio] = useState('9:16');
  const [projSceneCount, setProjSceneCount] = useState(6);
  const [projCategory, setProjCategory] = useState('scifi');
  const [projTheme, setProjTheme] = useState('underdog');
  const [projToneSerious, setProjToneSerious] = useState(60);
  const [projToneDark, setProjToneDark] = useState(40);
  const [selectedCharIds, setSelectedCharIds] = useState<string[]>([]);

  useEffect(() => {
    loadProjects();
    loadCharacters();
    setActiveProjectId(null);
    setActiveProject(null);
    setActivePage('dashboard');
  }, [loadProjects, loadCharacters, setActiveProjectId, setActiveProject, setActivePage]);

  const activeProvider = getActiveProvider();
  const needsApiSetup =
    activeProvider &&
    ((activeProvider.id !== 'ollama' &&
      activeProvider.id !== '9router' &&
      !activeProvider.apiKey?.trim()) ||
      !activeProvider.model?.trim());

  const dismissBanner = () => {
    setBannerDismissed(true);
    try {
      localStorage.setItem(ONBOARDING_DISMISSED_KEY, '1');
    } catch {
      // ignore storage errors
    }
  };

  const openProject = (id: string) => {
    setActiveProjectId(id);
    setActivePage('studio');
    navigate(`/project/${id}/studio`);
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projName.trim()) {
      toast.error('Give your project a short title.');
      return;
    }
    try {
      const id = await addProject({
        name: projName.trim(),
        description: projDesc.trim(),
        category: projCategory,
        theme: projTheme,
        tone: { serious: projToneSerious, dark: projToneDark },
        platform: projPlatform,
        aspectRatio: projRatio,
        characterIds: selectedCharIds,
        tags: [projPlatform, projCategory],
        sceneCount: projSceneCount,
      });
      toast.success('Project created.');
      setIsNewModalOpen(false);
      setProjName('');
      setProjDesc('');
      setProjSceneCount(6);
      setSelectedCharIds([]);
      openProject(id);
    } catch {
      toast.error('Failed to create project.');
    }
  };

  const handleExport = (e: React.MouseEvent, projectId: string) => {
    e.stopPropagation();
    const proj = projects.find((p) => p.id === projectId);
    if (!proj) return;
    const linkedChars = characters.filter((c) => proj.characterIds.includes(c.id));
    exportProjectToFile(proj, linkedChars);
    toast.success(`Exported "${proj.name}.dsp"`);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    setIsImporting(true);
    const toastId = toast.loading('Importing project backup…');
    try {
      const backup = await parseBackupFile(file);
      if (!backup?.project) throw new Error('No project data found in backup file.');
      const now = new Date();
      const newProjectId = `proj_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      await db.projects.put({
        ...backup.project,
        id: newProjectId,
        name: `${backup.project.name} (Imported)`,
        isDemo: false,
        createdAt: now,
        updatedAt: now,
        scenes: backup.project.scenes.map((s) => ({ ...s, projectId: newProjectId })),
      });
      if (backup.characters?.length) {
        for (const char of backup.characters) {
          const existing = await db.characters.get(char.id);
          if (!existing) await db.characters.put(char);
        }
      }
      await loadProjects();
      await loadCharacters();
      toast.success(`Imported "${backup.project.name}"`, { id: toastId });
    } catch (err: any) {
      toast.error(`Import failed: ${err.message}`, { id: toastId });
    } finally {
      setIsImporting(false);
    }
  };

  const filteredProjects = projects.filter(
    (p) =>
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.description.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Hero Action Header */}
      <section
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
          gap: '16px',
          padding: '22px 24px',
          borderRadius: 'var(--radius-lg)',
          border: '1px solid var(--border-default)',
          background:
            'radial-gradient(circle at 88% 15%, rgba(232,155,60,0.14), transparent 52%), var(--bg-card)',
        }}
      >
        <div style={{ maxWidth: '580px' }}>
          <h2
            className="font-display"
            style={{ margin: '0 0 6px', fontSize: '1.65rem', fontWeight: 700 }}
          >
            Your Video Projects
          </h2>
          <p style={{ margin: 0, fontSize: '13.5px', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
            Draft scenes, lock camera & lighting, copy prompts to Gemini/ChatGPT, paste frames back, and ship Veo/Kling/Wan-LTX clips in order.
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          <Button
            variant="primary"
            size="md"
            icon={<Plus size={16} />}
            onClick={() => setIsNewModalOpen(true)}
          >
            New Project
          </Button>
          <Button
            variant="secondary"
            size="md"
            icon={<Lightbulb size={15} />}
            onClick={() => navigate('/ideas')}
          >
            Start from Idea / Script
          </Button>
          <input
            ref={importInputRef}
            type="file"
            accept=".dsp,.json"
            style={{ display: 'none' }}
            onChange={handleImportFile}
          />
          <Button
            variant="ghost"
            size="md"
            icon={<Upload size={15} />}
            onClick={() => importInputRef.current?.click()}
            disabled={isImporting}
            style={{ border: '1px solid var(--border-default)' }}
          >
            {isImporting ? 'Importing…' : 'Import .dsp'}
          </Button>
        </div>
      </section>

      {/* Dismissible 3-Step First-Run Guide */}
      {!bannerDismissed && (
        <section
          className="bf-panel"
          style={{
            borderColor: needsApiSetup ? 'var(--border-accent)' : 'var(--border-default)',
            backgroundColor: 'var(--bg-elevated)',
            position: 'relative',
          }}
        >
          <button
            type="button"
            onClick={dismissBanner}
            aria-label="Dismiss getting started guide"
            className="bf-dialog-close"
            style={{ position: 'absolute', top: '10px', right: '10px' }}
          >
            <X size={15} />
          </button>
          <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--accent-primary)', marginBottom: '10px', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            Quick Start · 3 Steps
          </div>
          <div className="studio-form-row-3" style={{ gap: '12px', paddingRight: '24px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <div style={{ fontSize: '13px', fontWeight: 600 }}>1. Connect a free API key</div>
              <div style={{ fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                Prompts are written by AI using your own key (only once per setup).
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '4px' }}>
                <button
                  type="button"
                  onClick={() => navigate('/settings')}
                  className="bf-btn bf-btn-secondary bf-btn-sm"
                >
                  <KeyRound size={12} /> Open Settings
                </button>
                <a
                  href="https://aistudio.google.com/apikey"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bf-btn bf-btn-ghost bf-btn-sm"
                  style={{ textDecoration: 'none', color: 'var(--accent-primary)' }}
                >
                  Get free Gemini key <ExternalLink size={11} />
                </a>
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <div style={{ fontSize: '13px', fontWeight: 600 }}>2. Work scene-by-scene</div>
              <div style={{ fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                Story & Rig → Image Prompt & Frame → Script & Voice → Video Motion.
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <div style={{ fontSize: '13px', fontWeight: 600 }}>3. Side-by-side workflow</div>
              <div style={{ fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                Dock Bosonfield next to Gemini or ChatGPT. Copy prompt out, Ctrl+V the frame right back in.
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Search & List Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
        <div style={{ fontSize: '13.5px', fontWeight: 600, color: 'var(--text-secondary)' }}>
          {filteredProjects.length} {filteredProjects.length === 1 ? 'Project' : 'Projects'}
        </div>
        <div style={{ position: 'relative', width: 'min(280px, 100%)' }}>
          <Search
            size={15}
            style={{
              position: 'absolute',
              left: '11px',
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--text-muted)',
              pointerEvents: 'none',
            }}
          />
          <input
            type="text"
            className="bf-input"
            placeholder="Filter projects…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{ paddingLeft: '34px' }}
          />
        </div>
      </div>

      {/* Project Grid */}
      {isLoading ? (
        <LoadingSpinner label="Loading projects…" />
      ) : filteredProjects.length === 0 ? (
        <div
          className="bf-panel"
          style={{ textAlign: 'center', padding: '48px 20px', borderStyle: 'dashed' }}
        >
          <Film size={32} style={{ color: 'var(--text-muted)', marginBottom: '10px', opacity: 0.6 }} />
          <div style={{ fontSize: '15px', fontWeight: 600, marginBottom: '4px' }}>
            {searchQuery ? 'No matching projects' : 'No projects yet'}
          </div>
          <div style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '16px' }}>
            {searchQuery
              ? 'Try another search keyword.'
              : 'Create a project or start from an idea / existing script.'}
          </div>
          <Button variant="primary" size="sm" onClick={() => setIsNewModalOpen(true)}>
            Create First Project
          </Button>
        </div>
      ) : (
        <div className="project-grid">
          {filteredProjects.map((proj) => {
            const totalScenes = proj.scenes.length || 1;
            const imgDone = proj.scenes.filter((s) => Boolean(s.generatedImageUrl)).length;
            const promptDone = proj.scenes.filter((s) => Boolean(s.imagePrompt?.assembledPrompt)).length;
            const scriptDone = proj.scenes.filter((s) => Boolean(s.script?.narration)).length;
            const vidDone = proj.scenes.filter((s) => Boolean(s.videoPrompt?.veoPrompt || s.videoPrompt?.klingPrompt)).length;
            const overallPct = Math.round(((imgDone + promptDone + scriptDone + vidDone) / (totalScenes * 4)) * 100);
            const cover = proj.scenes.find((s) => s.generatedImageUrl)?.generatedImageUrl;

            return (
              <article
                key={proj.id}
                className="glass-card"
                onClick={() => openProject(proj.id)}
                style={{
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  overflow: 'hidden',
                }}
              >
                {/* Cover Preview Strip */}
                <div
                  style={{
                    height: '126px',
                    backgroundColor: 'var(--bg-primary)',
                    borderBottom: '1px solid var(--border-subtle)',
                    position: 'relative',
                    overflow: 'hidden',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {cover ? (
                    <img
                      src={cover}
                      alt={proj.name}
                      style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                    />
                  ) : (
                    <Film size={28} style={{ color: 'var(--text-muted)', opacity: 0.45 }} />
                  )}
                  <div
                    style={{
                      position: 'absolute',
                      top: '10px',
                      left: '10px',
                      display: 'flex',
                      gap: '6px',
                      flexWrap: 'wrap',
                    }}
                  >
                    <span className="bf-pill bf-pill-amber" style={{ backdropFilter: 'blur(6px)' }}>
                      {proj.aspectRatio || '9:16'}
                    </span>
                    {proj.isDemo && (
                      <span className="bf-pill bf-pill-green" style={{ backdropFilter: 'blur(6px)' }}>
                        Sample Project
                      </span>
                    )}
                  </div>
                </div>

                {/* Body */}
                <div style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: '10px', flex: 1 }}>
                  <div>
                    <h3
                      className="font-display"
                      style={{
                        margin: '0 0 4px',
                        fontSize: '1rem',
                        fontWeight: 600,
                        color: 'var(--text-primary)',
                      }}
                    >
                      {proj.name}
                    </h3>
                    <p
                      style={{
                        margin: 0,
                        fontSize: '12.5px',
                        color: 'var(--text-secondary)',
                        lineHeight: 1.45,
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                      }}
                    >
                      {proj.description || 'No description yet.'}
                    </p>
                  </div>

                  {/* Scene completion progress */}
                  <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11.5px', color: 'var(--text-muted)' }}>
                      <span>{proj.scenes.length} scenes · {imgDone}/{proj.scenes.length} frames</span>
                      <span className="font-mono" style={{ color: overallPct === 100 ? 'var(--accent-success)' : 'var(--text-secondary)' }}>
                        {overallPct}%
                      </span>
                    </div>
                    <div
                      style={{
                        height: '5px',
                        borderRadius: '9999px',
                        backgroundColor: 'var(--bg-tertiary)',
                        overflow: 'hidden',
                      }}
                    >
                      <div
                        style={{
                          width: `${overallPct}%`,
                          height: '100%',
                          backgroundColor: overallPct === 100 ? 'var(--accent-success)' : 'var(--accent-primary)',
                          borderRadius: '9999px',
                        }}
                      />
                    </div>
                  </div>

                  {/* Footer Actions */}
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      borderTop: '1px solid var(--border-subtle)',
                      paddingTop: '10px',
                      fontSize: '11.5px',
                      color: 'var(--text-muted)',
                    }}
                  >
                    <span>{new Date(proj.updatedAt).toLocaleDateString()}</span>
                    <div style={{ display: 'flex', gap: '2px' }}>
                      <button
                        type="button"
                        className="bf-dialog-close"
                        style={{ width: '28px', height: '28px' }}
                        title="Export .dsp backup"
                        aria-label={`Export ${proj.name}`}
                        onClick={(e) => handleExport(e, proj.id)}
                      >
                        <Download size={14} />
                      </button>
                      <button
                        type="button"
                        className="bf-dialog-close"
                        style={{ width: '28px', height: '28px' }}
                        title="Duplicate project"
                        aria-label={`Duplicate ${proj.name}`}
                        onClick={async (e) => {
                          e.stopPropagation();
                          await duplicateProject(proj.id);
                          toast.success('Project duplicated.');
                        }}
                      >
                        <Copy size={14} />
                      </button>
                      <button
                        type="button"
                        className="bf-dialog-close"
                        style={{ width: '28px', height: '28px', color: 'var(--accent-danger)' }}
                        title="Delete project"
                        aria-label={`Delete ${proj.name}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeleteTarget({ id: proj.id, name: proj.name });
                        }}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* 1-Step New Project Modal */}
      <Modal
        isOpen={isNewModalOpen}
        onClose={() => setIsNewModalOpen(false)}
        title="New Video Project"
        size="md"
      >
        <form onSubmit={handleCreateProject} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div>
            <label className="bf-label" htmlFor="np-name">Project Name</label>
            <input
              id="np-name"
              className="bf-input"
              placeholder="e.g. Midnight Ramen Run"
              value={projName}
              onChange={(e) => setProjName(e.target.value)}
              autoFocus
            />
          </div>

          <div className="studio-form-row">
            <div>
              <label className="bf-label" htmlFor="np-platform">Platform</label>
              <select
                id="np-platform"
                className="bf-select"
                value={projPlatform}
                onChange={(e) => {
                  const val = e.target.value as Platform;
                  setProjPlatform(val);
                  if (val === 'youtube') setProjRatio('16:9');
                  else if (['tiktok', 'youtube_shorts', 'instagram_reels'].includes(val)) setProjRatio('9:16');
                }}
              >
                <option value="youtube_shorts">YouTube Shorts (9:16)</option>
                <option value="tiktok">TikTok (9:16)</option>
                <option value="instagram_reels">Instagram Reels (9:16)</option>
                <option value="youtube">YouTube Landscape (16:9)</option>
                <option value="custom">Custom</option>
              </select>
            </div>
            <div>
              <label className="bf-label" htmlFor="np-ratio">Aspect Ratio</label>
              <select
                id="np-ratio"
                className="bf-select"
                value={projRatio}
                onChange={(e) => setProjRatio(e.target.value)}
              >
                {ASPECT_RATIOS.map((ar) => (
                  <option key={ar.id} value={ar.id}>
                    {ar.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <span className="bf-label">Scenes</span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {[3, 4, 6, 8, 10, 12].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setProjSceneCount(n)}
                  className={`bf-pill font-mono ${projSceneCount === n ? 'bf-pill-amber' : ''}`}
                  style={{ cursor: 'pointer', padding: '5px 11px', fontSize: '12px' }}
                >
                  {n} scenes
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="bf-label" htmlFor="np-desc">One-line Concept (Optional)</label>
            <textarea
              id="np-desc"
              className="bf-textarea"
              rows={2}
              placeholder="What happens in this short video?"
              value={projDesc}
              onChange={(e) => setProjDesc(e.target.value)}
            />
          </div>

          {characters.length > 0 && (
            <div>
              <span className="bf-label">Assign Cast (Optional)</span>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                {characters.map((c) => {
                  const active = selectedCharIds.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() =>
                        setSelectedCharIds((prev) =>
                          prev.includes(c.id) ? prev.filter((id) => id !== c.id) : [...prev, c.id]
                        )
                      }
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        padding: '5px 10px',
                        borderRadius: '9999px',
                        fontSize: '12px',
                        border: `1px solid ${active ? 'var(--accent-primary)' : 'var(--border-default)'}`,
                        background: active ? 'var(--accent-soft)' : 'var(--bg-tertiary)',
                        color: active ? 'var(--accent-primary)' : 'var(--text-secondary)',
                        cursor: 'pointer',
                      }}
                    >
                      <UserCheck size={12} /> {c.name} (@{c.alias})
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <details className="bf-disclosure">
            <summary>
              <span>Genre & Tone (Optional)</span>
              <ChevronDown size={15} style={{ color: 'var(--text-muted)' }} />
            </summary>
            <div className="bf-disclosure-content" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div className="studio-form-row">
                <div>
                  <label className="bf-label" htmlFor="np-cat">Category</label>
                  <select
                    id="np-cat"
                    className="bf-select"
                    value={projCategory}
                    onChange={(e) => setProjCategory(e.target.value)}
                  >
                    <option value="scifi">Sci-Fi</option>
                    <option value="comedy">Comedy</option>
                    <option value="horror">Horror</option>
                    <option value="action">Action</option>
                    <option value="drama">Drama</option>
                    <option value="fantasy">Fantasy</option>
                    <option value="motivational">Motivational</option>
                    <option value="ugc_ad">UGC / Product Ad</option>
                  </select>
                </div>
                <div>
                  <label className="bf-label" htmlFor="np-theme">Story Theme</label>
                  <select
                    id="np-theme"
                    className="bf-select"
                    value={projTheme}
                    onChange={(e) => setProjTheme(e.target.value)}
                  >
                    <option value="underdog">Underdog Story</option>
                    <option value="quest">Quest / Journey</option>
                    <option value="transformation">Transformation</option>
                    <option value="revenge">Revenge Arc</option>
                    <option value="redemption">Redemption Arc</option>
                  </select>
                </div>
              </div>

              <div className="studio-form-row">
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '4px' }}>
                    <span>Serious Tone</span>
                    <strong>{projToneSerious}%</strong>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={projToneSerious}
                    onChange={(e) => setProjToneSerious(Number(e.target.value))}
                    style={{ width: '100%', accentColor: 'var(--accent-primary)' }}
                  />
                </div>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '4px' }}>
                    <span>Dark Atmosphere</span>
                    <strong>{projToneDark}%</strong>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={projToneDark}
                    onChange={(e) => setProjToneDark(Number(e.target.value))}
                    style={{ width: '100%', accentColor: 'var(--accent-primary)' }}
                  />
                </div>
              </div>
            </div>
          </details>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', paddingTop: '6px' }}>
            <Button variant="secondary" size="sm" onClick={() => setIsNewModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" icon={<Plus size={14} />}>
              Create & Open Studio
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title="Delete Project"
        message={`Permanently delete "${deleteTarget?.name || ''}" and all its scenes, prompts, and frames? This cannot be undone.`}
        confirmLabel="Delete Project"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) {
            await deleteProject(deleteTarget.id);
            toast.success('Project deleted.');
          }
          setDeleteTarget(null);
        }}
      />
    </div>
  );
};

export default DashboardPage;
