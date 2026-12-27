import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FolderOpen, Library, Search } from 'lucide-react';
import { useProjectStore } from '../store/useProjectStore';
import { useUIStore } from '../store/useUIStore';
import { CopyButton } from '../components/common/CopyButton';
import { LoadingSpinner } from '../components/common/LoadingSpinner';

interface LibraryItem {
  id: string;
  text: string;
  type: 'Image Prompt' | 'Veo 3' | 'Kling 2.x' | 'Wan/LTX' | 'Runway Gen-3' | 'Universal Video' | 'Script Narration';
  projectId: string;
  projectName: string;
  sceneIndex: number;
  sceneNumber: number;
  route: 'images' | 'video' | 'scripts';
}

export const PromptLibraryPage: React.FC = () => {
  const navigate = useNavigate();
  const { projects, loadProjects, isLoading } = useProjectStore();
  const { setActiveProjectId, setActiveSceneIndex, setActivePage } = useUIStore();

  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [projectFilter, setProjectFilter] = useState('all');

  useEffect(() => {
    loadProjects();
    setActivePage('library');
  }, [loadProjects, setActivePage]);

  const items: LibraryItem[] = [];
  projects.forEach((p) => {
    p.scenes.forEach((s, idx) => {
      if (s.imagePrompt?.assembledPrompt) {
        items.push({
          id: `${s.id}_img`,
          text: s.imagePrompt.assembledPrompt,
          type: 'Image Prompt',
          projectId: p.id,
          projectName: p.name,
          sceneIndex: idx,
          sceneNumber: s.sceneNumber,
          route: 'images',
        });
      }
      if (s.videoPrompt?.veoPrompt) {
        items.push({ id: `${s.id}_veo`, text: s.videoPrompt.veoPrompt, type: 'Veo 3', projectId: p.id, projectName: p.name, sceneIndex: idx, sceneNumber: s.sceneNumber, route: 'video' });
      }
      if (s.videoPrompt?.klingPrompt) {
        items.push({ id: `${s.id}_kling`, text: s.videoPrompt.klingPrompt, type: 'Kling 2.x', projectId: p.id, projectName: p.name, sceneIndex: idx, sceneNumber: s.sceneNumber, route: 'video' });
      }
      if (s.videoPrompt?.wanLtxPrompt) {
        items.push({ id: `${s.id}_wan`, text: s.videoPrompt.wanLtxPrompt, type: 'Wan/LTX', projectId: p.id, projectName: p.name, sceneIndex: idx, sceneNumber: s.sceneNumber, route: 'video' });
      }
      if (s.videoPrompt?.runwayPrompt) {
        items.push({ id: `${s.id}_runway`, text: s.videoPrompt.runwayPrompt, type: 'Runway Gen-3', projectId: p.id, projectName: p.name, sceneIndex: idx, sceneNumber: s.sceneNumber, route: 'video' });
      }
      if (s.videoPrompt?.generalPrompt) {
        items.push({ id: `${s.id}_gen`, text: s.videoPrompt.generalPrompt, type: 'Universal Video', projectId: p.id, projectName: p.name, sceneIndex: idx, sceneNumber: s.sceneNumber, route: 'video' });
      }
      if (s.script?.narration) {
        items.push({ id: `${s.id}_scr`, text: s.script.narration, type: 'Script Narration', projectId: p.id, projectName: p.name, sceneIndex: idx, sceneNumber: s.sceneNumber, route: 'scripts' });
      }
    });
  });

  const filtered = items.filter((it) => {
    const q = query.toLowerCase();
    return (
      (!q || it.text.toLowerCase().includes(q) || it.projectName.toLowerCase().includes(q)) &&
      (typeFilter === 'all' || it.type === typeFilter) &&
      (projectFilter === 'all' || it.projectId === projectFilter)
    );
  });

  const jump = (it: LibraryItem) => {
    setActiveProjectId(it.projectId);
    setActiveSceneIndex(it.sceneIndex);
    navigate(`/project/${it.projectId}/${it.route}`);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div>
        <h2 className="font-display" style={{ margin: '0 0 4px', fontSize: '1.4rem' }}>
          Prompt Library
        </h2>
        <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-secondary)' }}>
          Search and copy every prompt and voiceover line across all projects, or jump straight to its scene.
        </p>
      </div>

      <div className="bf-panel studio-form-row-3">
        <div style={{ position: 'relative' }}>
          <Search size={15} style={{ position: 'absolute', left: '11px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          <input className="bf-input" placeholder="Search prompt text…" value={query} onChange={(e) => setQuery(e.target.value)} style={{ paddingLeft: '34px' }} />
        </div>
        <select className="bf-select" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
          <option value="all">All Types ({items.length})</option>
          <option value="Image Prompt">Image Prompt</option>
          <option value="Veo 3">Veo 3</option>
          <option value="Kling 2.x">Kling 2.x</option>
          <option value="Wan/LTX">Wan/LTX</option>
          <option value="Runway Gen-3">Runway Gen-3</option>
          <option value="Universal Video">Universal Video</option>
          <option value="Script Narration">Script Narration</option>
        </select>
        <select className="bf-select" value={projectFilter} onChange={(e) => setProjectFilter(e.target.value)}>
          <option value="all">All Projects</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>
      </div>

      {isLoading ? (
        <LoadingSpinner label="Loading prompt library…" />
      ) : filtered.length === 0 ? (
        <div className="bf-panel" style={{ textAlign: 'center', padding: '48px 20px', borderStyle: 'dashed', color: 'var(--text-muted)' }}>
          <Library size={28} style={{ opacity: 0.45, marginBottom: '8px' }} />
          <div style={{ fontWeight: 600, color: 'var(--text-secondary)' }}>No prompts match</div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {filtered.map((it) => (
            <div key={it.id} className="bf-panel" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <span className={`bf-pill ${it.type === 'Image Prompt' ? 'bf-pill-amber' : it.type === 'Script Narration' ? 'bf-pill-green' : ''}`}>
                    {it.type}
                  </span>
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                    <strong style={{ color: 'var(--text-secondary)' }}>{it.projectName}</strong> · Scene {it.sceneNumber}
                  </span>
                </div>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <button
                    type="button"
                    className="bf-btn bf-btn-ghost bf-btn-sm"
                    style={{ border: '1px solid var(--border-default)' }}
                    onClick={() => jump(it)}
                  >
                    <FolderOpen size={12} /> Jump to Scene
                  </button>
                  <CopyButton text={it.text} label={it.type} size="sm" />
                </div>
              </div>
              <div className="font-mono" style={{ fontSize: '12.2px', lineHeight: 1.55, whiteSpace: 'pre-wrap', color: 'var(--text-primary)' }}>
                {it.text}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default PromptLibraryPage;
