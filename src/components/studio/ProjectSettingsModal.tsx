import React, { useEffect, useState } from 'react';
import { UserCheck } from 'lucide-react';
import { toast } from 'sonner';
import { Project } from '../../types/project';
import { Character } from '../../types/character';
import { Platform } from '../../types/settings';
import { ASPECT_RATIOS } from '../../data/aspectRatios';
import { usePresetStore } from '../../store/usePresetStore';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';

interface ProjectSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  project: Project;
  characters: Character[];
  onSave: (updates: Partial<Project>) => Promise<void>;
}

export const ProjectSettingsModal: React.FC<ProjectSettingsModalProps> = ({
  isOpen,
  onClose,
  project,
  characters,
  onSave,
}) => {
  const { categories, themes } = usePresetStore();
  const [name, setName] = useState(project.name);
  const [description, setDescription] = useState(project.description);
  const [platform, setPlatform] = useState<Platform>(project.platform);
  const [aspectRatio, setAspectRatio] = useState(project.aspectRatio || '9:16');
  const [status, setStatus] = useState<Project['status']>(project.status);
  const [category, setCategory] = useState(project.category);
  const [theme, setTheme] = useState(project.theme);
  const [characterIds, setCharacterIds] = useState<string[]>(project.characterIds || []);

  useEffect(() => {
    if (isOpen) {
      setName(project.name);
      setDescription(project.description);
      setPlatform(project.platform);
      setAspectRatio(project.aspectRatio || '9:16');
      setStatus(project.status);
      setCategory(project.category);
      setTheme(project.theme);
      setCharacterIds(project.characterIds || []);
    }
  }, [isOpen, project]);

  const toggleChar = (id: string) => {
    setCharacterIds((prev) =>
      prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]
    );
  };

  const handleSave = async () => {
    if (!name.trim()) {
      toast.error('Project name is required.');
      return;
    }
    await onSave({
      name: name.trim(),
      description,
      platform,
      aspectRatio,
      status,
      category,
      theme,
      characterIds,
    });
    toast.success('Project settings updated.');
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Project Settings & Cast" size="md">
      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div>
          <label className="bf-label" htmlFor="ps-name">Project Name</label>
          <input
            id="ps-name"
            className="bf-input"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>

        <div>
          <label className="bf-label" htmlFor="ps-desc">Concept / Synopsis</label>
          <textarea
            id="ps-desc"
            className="bf-textarea"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>

        <div className="studio-form-row">
          <div>
            <label className="bf-label" htmlFor="ps-platform">Target Platform</label>
            <select
              id="ps-platform"
              className="bf-select"
              value={platform}
              onChange={(e) => setPlatform(e.target.value as Platform)}
            >
              <option value="youtube_shorts">YouTube Shorts</option>
              <option value="tiktok">TikTok</option>
              <option value="instagram_reels">Instagram Reels</option>
              <option value="youtube">YouTube Landscape</option>
              <option value="custom">Custom</option>
            </select>
          </div>
          <div>
            <label className="bf-label" htmlFor="ps-ratio">Aspect Ratio</label>
            <select
              id="ps-ratio"
              className="bf-select"
              value={aspectRatio}
              onChange={(e) => setAspectRatio(e.target.value)}
            >
              {ASPECT_RATIOS.map((ar) => (
                <option key={ar.id} value={ar.id}>
                  {ar.label} — {ar.description}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="studio-form-row-3">
          <div>
            <label className="bf-label" htmlFor="ps-status">Status</label>
            <select
              id="ps-status"
              className="bf-select"
              value={status}
              onChange={(e) => setStatus(e.target.value as Project['status'])}
            >
              <option value="draft">Draft</option>
              <option value="in_progress">In Progress</option>
              <option value="completed">Completed</option>
              <option value="archived">Archived</option>
            </select>
          </div>
          <div>
            <label className="bf-label" htmlFor="ps-cat">Category</label>
            <select
              id="ps-cat"
              className="bf-select"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="bf-label" htmlFor="ps-theme">Theme</label>
            <select
              id="ps-theme"
              className="bf-select"
              value={theme}
              onChange={(e) => setTheme(e.target.value)}
            >
              {themes.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <span className="bf-label">Assigned Cast (Soul ID)</span>
          {characters.length === 0 ? (
            <div
              style={{
                padding: '12px',
                border: '1px dashed var(--border-default)',
                borderRadius: '8px',
                fontSize: '12.5px',
                color: 'var(--text-muted)',
              }}
            >
              No characters yet. Create one in Cast (Soul ID) to reference with @alias.
            </div>
          ) : (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {characters.map((c) => {
                const selected = characterIds.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => toggleChar(c.id)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '6px 11px',
                      borderRadius: '9999px',
                      border: `1px solid ${selected ? 'var(--accent-primary)' : 'var(--border-default)'}`,
                      backgroundColor: selected ? 'var(--accent-soft)' : 'var(--bg-tertiary)',
                      color: selected ? 'var(--accent-primary)' : 'var(--text-secondary)',
                      fontSize: '12.5px',
                      fontWeight: 500,
                      cursor: 'pointer',
                    }}
                  >
                    <UserCheck size={13} />
                    <span>{c.name}</span>
                    <span className="font-mono" style={{ fontSize: '11px', opacity: 0.8 }}>
                      @{c.alias}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', paddingTop: '8px', borderTop: '1px solid var(--border-subtle)' }}>
          <Button variant="secondary" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" size="sm" onClick={handleSave}>
            Save Project Settings
          </Button>
        </div>
      </div>
    </Modal>
  );
};
