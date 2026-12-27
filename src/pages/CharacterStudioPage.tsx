import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  ClipboardPaste,
  Edit2,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  User,
} from 'lucide-react';
import { toast } from 'sonner';
import { useCharacterStore } from '../store/useCharacterStore';
import { useProjectStore } from '../store/useProjectStore';
import { useUIStore } from '../store/useUIStore';
import { aiClient } from '../api/client';
import {
  compressImageFile,
  extractImageFromClipboardEvent,
} from '../utils/imageCompression';
import { Button } from '../components/common/Button';
import { Modal } from '../components/common/Modal';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { LoadingSpinner } from '../components/common/LoadingSpinner';

export const CharacterStudioPage: React.FC = () => {
  const navigate = useNavigate();
  const { characters, isLoading, loadCharacters, addCharacter, updateCharacter, deleteCharacter } =
    useCharacterStore();
  const { activeProject, updateProject } = useProjectStore();
  const { setActivePage } = useUIStore();

  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);
  const [assignToActive, setAssignToActive] = useState(true);

  const [name, setName] = useState('');
  const [alias, setAlias] = useState('');
  const [body, setBody] = useState('');
  const [face, setFace] = useState('');
  const [clothing, setClothing] = useState('');
  const [accessories, setAccessories] = useState('');
  const [colors, setColors] = useState('');
  const [distinguishingFeatures, setDistinguishingFeatures] = useState('');
  const [personality, setPersonality] = useState('');
  const [referenceImages, setReferenceImages] = useState<string[]>([]);
  const [aiRawInput, setAiRawInput] = useState('');
  const [isAIParsing, setIsAIParsing] = useState(false);
  const [isAnalyzingImage, setIsAnalyzingImage] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadCharacters();
    setActivePage('characters');
  }, [loadCharacters, setActivePage]);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setAlias('');
    setBody('');
    setFace('');
    setClothing('');
    setAccessories('');
    setColors('');
    setDistinguishingFeatures('');
    setPersonality('');
    setReferenceImages([]);
    setAiRawInput('');
    setAssignToActive(true);
  };

  const openEdit = (id: string) => {
    const c = characters.find((ch) => ch.id === id);
    if (!c) return;
    setEditingId(id);
    setName(c.name);
    setAlias(c.alias);
    setBody(c.appearance.body);
    setFace(c.appearance.face);
    setClothing(c.appearance.clothing);
    setAccessories(c.appearance.accessories);
    setColors(c.appearance.colors.join(', '));
    setDistinguishingFeatures(c.appearance.distinguishingFeatures);
    setPersonality(c.personality);
    setReferenceImages(c.referenceImages || []);
    setAiRawInput('');
    setIsEditorOpen(true);
  };

  const addCompressedImage = async (file: File | Blob) => {
    if (!file.type.startsWith('image/')) {
      toast.error('Please use PNG, JPG, or WebP images.');
      return;
    }
    try {
      const compressed = await compressImageFile(file, { maxDimension: 1024, quality: 0.82 });
      setReferenceImages((prev) => [...prev.slice(0, 2), compressed]);
      toast.success('Reference image added (compressed).');
    } catch {
      toast.error('Failed to process image.');
    }
  };

  const handleSave = async () => {
    if (!name.trim() || !alias.trim()) {
      toast.error('Both Name and @alias are required.');
      return;
    }
    const cleanAlias = alias.toLowerCase().replace(/[^a-z0-9_]/g, '');
    const appearance = {
      body,
      face,
      clothing,
      accessories,
      colors: colors.split(',').map((s) => s.trim()).filter(Boolean),
      distinguishingFeatures,
    };

    if (editingId) {
      await updateCharacter(editingId, {
        name: name.trim(),
        alias: cleanAlias,
        description: body || name.trim(),
        appearance,
        personality,
        referenceImages,
      });
      toast.success('Character updated.');
    } else {
      const newId = await addCharacter({
        name: name.trim(),
        alias: cleanAlias,
        description: body || name.trim(),
        appearance,
        personality,
        referenceImages,
        variants: [],
      });
      if (activeProject && assignToActive) {
        const nextIds = Array.from(new Set([...(activeProject.characterIds || []), newId]));
        await updateProject(activeProject.id, { characterIds: nextIds }, { immediate: true });
        toast.success(`Character created & assigned to "${activeProject.name}".`);
      } else {
        toast.success('Character created.');
      }
    }
    setIsEditorOpen(false);
  };

  const toggleInActiveProject = async (charId: string) => {
    if (!activeProject) return;
    const curr = activeProject.characterIds || [];
    const exists = curr.includes(charId);
    const next = exists ? curr.filter((id) => id !== charId) : [...curr, charId];
    await updateProject(activeProject.id, { characterIds: next }, { immediate: true });
    toast.success(
      exists
        ? `Removed from "${activeProject.name}".`
        : `Assigned to "${activeProject.name}".`
    );
  };

  const handleAIParsing = async () => {
    if (!aiRawInput.trim()) return;
    setIsAIParsing(true);
    const toastId = toast.loading('Extracting character sheet…');
    try {
      const res = await aiClient.generateCharacter(aiRawInput.trim());
      setName(res.name || name);
      setAlias(res.alias || alias);
      setBody(res.appearance?.body || body);
      setFace(res.appearance?.face || face);
      setClothing(res.appearance?.clothing || clothing);
      setAccessories(res.appearance?.accessories || accessories);
      setColors(res.appearance?.colors?.join(', ') || colors);
      setDistinguishingFeatures(res.appearance?.distinguishingFeatures || distinguishingFeatures);
      setPersonality(res.personality || personality);
      toast.success('Character fields populated.', { id: toastId });
    } catch (err: any) {
      toast.error(err.message || 'AI parsing failed.', { id: toastId });
    } finally {
      setIsAIParsing(false);
    }
  };

  const handleAnalyzeImage = async () => {
    if (referenceImages.length === 0) {
      toast.error('Upload or paste a reference image first.');
      return;
    }
    setIsAnalyzingImage(true);
    const toastId = toast.loading('Analyzing reference image…');
    try {
      const res = await aiClient.analyzeCharacterImage(referenceImages[0]);
      setName(res.name || name);
      setAlias(res.alias || alias);
      setBody(res.appearance?.body || body);
      setFace(res.appearance?.face || face);
      setClothing(res.appearance?.clothing || clothing);
      setAccessories(res.appearance?.accessories || accessories);
      setColors(res.appearance?.colors?.join(', ') || colors);
      setDistinguishingFeatures(res.appearance?.distinguishingFeatures || distinguishingFeatures);
      setPersonality(res.personality || personality);
      toast.success('Visual attributes extracted.', { id: toastId });
    } catch (err: any) {
      toast.error(err.message || 'Vision analysis failed.', { id: toastId });
    } finally {
      setIsAnalyzingImage(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h2 className="font-display" style={{ margin: '0 0 4px', fontSize: '1.4rem' }}>
            Cast & Characters (Soul ID)
          </h2>
          <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-secondary)' }}>
            Mention characters with <code className="font-mono">@alias</code> inside any scene action to inject their exact look automatically.
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          {activeProject && (
            <Button
              variant="secondary"
              size="sm"
              icon={<ArrowLeft size={14} />}
              onClick={() => navigate(`/project/${activeProject.id}/studio`)}
            >
              Back to {activeProject.name}
            </Button>
          )}
          <Button
            variant="primary"
            icon={<Plus size={15} />}
            onClick={() => {
              resetForm();
              setIsEditorOpen(true);
            }}
          >
            New Character
          </Button>
        </div>
      </div>

      {isLoading ? (
        <LoadingSpinner label="Loading characters…" />
      ) : characters.length === 0 ? (
        <div className="bf-panel" style={{ textAlign: 'center', padding: '52px 20px', borderStyle: 'dashed' }}>
          <User size={30} style={{ color: 'var(--text-muted)', marginBottom: '10px', opacity: 0.5 }} />
          <div style={{ fontWeight: 600, marginBottom: '4px' }}>No characters yet</div>
          <p style={{ fontSize: '12.5px', color: 'var(--text-muted)', marginBottom: '14px' }}>
            Create a character sheet once and reuse it across every scene and project.
          </p>
          <Button variant="primary" size="sm" onClick={() => { resetForm(); setIsEditorOpen(true); }}>
            Create Character
          </Button>
        </div>
      ) : (
        <div className="project-grid">
          {characters.map((c) => (
            <article key={c.id} className="glass-card" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                {c.referenceImages?.[0] ? (
                  <img
                    src={c.referenceImages[0]}
                    alt={c.name}
                    style={{ width: '54px', height: '54px', borderRadius: '10px', objectFit: 'cover', border: '1px solid var(--border-default)', flexShrink: 0 }}
                  />
                ) : (
                  <div
                    style={{
                      width: '54px',
                      height: '54px',
                      borderRadius: '10px',
                      backgroundColor: 'var(--bg-tertiary)',
                      border: '1px solid var(--border-default)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: 'var(--accent-primary)',
                      flexShrink: 0,
                    }}
                  >
                    <User size={22} />
                  </div>
                )}
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div className="font-display" style={{ fontWeight: 600, fontSize: '1rem' }}>
                    {c.name}
                  </div>
                  <span className="bf-pill bf-pill-amber font-mono" style={{ marginTop: '3px' }}>
                    @{c.alias}
                  </span>
                </div>
              </div>

              <p style={{ margin: 0, fontSize: '12.5px', color: 'var(--text-secondary)', lineHeight: 1.45, display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                {c.promptSnippet || c.description}
              </p>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', marginTop: 'auto', borderTop: '1px solid var(--border-subtle)', paddingTop: '10px', flexWrap: 'wrap' }}>
                {activeProject ? (
                  (() => {
                    const inProj = (activeProject.characterIds || []).includes(c.id);
                    return (
                      <Button
                        variant={inProj ? 'success' : 'secondary'}
                        size="sm"
                        icon={inProj ? <Check size={12} /> : <Plus size={12} />}
                        onClick={() => toggleInActiveProject(c.id)}
                      >
                        {inProj ? 'In Project' : 'Add to Project'}
                      </Button>
                    );
                  })()
                ) : (
                  <span />
                )}
                <div style={{ display: 'flex', gap: '6px' }}>
                  <Button variant="secondary" size="sm" icon={<Edit2 size={13} />} onClick={() => openEdit(c.id)}>
                    Edit
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    icon={<Trash2 size={13} />}
                    onClick={() => setDeleteTarget({ id: c.id, name: c.name })}
                    style={{ color: 'var(--accent-danger)' }}
                    aria-label={`Delete ${c.name}`}
                  />
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Character Editor Modal */}
      <Modal
        isOpen={isEditorOpen}
        onClose={() => setIsEditorOpen(false)}
        title={editingId ? `Edit Character: ${name}` : 'New Character (Soul ID)'}
        size="lg"
      >
        <div
          style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}
          onPaste={(e) => {
            const file = extractImageFromClipboardEvent(e);
            if (file) {
              e.preventDefault();
              addCompressedImage(file);
            }
          }}
        >
          {/* AI Quick Builder */}
          <div className="bf-panel-elevated" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <span className="bf-label" style={{ margin: 0 }}>Quick-fill from description (AI)</span>
            <div style={{ display: 'flex', gap: '8px' }}>
              <input
                className="bf-input"
                placeholder="e.g. Tired cyberpunk detective in a rain-stained trench coat with glowing amber visor…"
                value={aiRawInput}
                onChange={(e) => setAiRawInput(e.target.value)}
              />
              <Button variant="primary" size="sm" icon={<Sparkles size={13} />} onClick={handleAIParsing} disabled={isAIParsing || !aiRawInput.trim()}>
                {isAIParsing ? 'Parsing…' : 'Fill Sheet'}
              </Button>
            </div>
          </div>

          <div className="studio-form-row">
            <div>
              <label className="bf-label" htmlFor="ch-name">Character Name</label>
              <input id="ch-name" className="bf-input" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div>
              <label className="bf-label" htmlFor="ch-alias">Mention Alias (no spaces)</label>
              <input id="ch-alias" className="bf-input font-mono" placeholder="e.g. kael" value={alias} onChange={(e) => setAlias(e.target.value)} />
            </div>
          </div>

          {/* Reference Images */}
          <div className="bf-panel" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
              <span className="bf-label" style={{ margin: 0 }}>Reference Images (up to 3 · Ctrl+V supported)</span>
              <div style={{ display: 'flex', gap: '6px' }}>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  multiple
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    Array.from(e.target.files || []).slice(0, 3).forEach(addCompressedImage);
                    e.target.value = '';
                  }}
                />
                <Button variant="secondary" size="sm" icon={<Upload size={13} />} onClick={() => fileRef.current?.click()}>
                  Upload
                </Button>
                <Button variant="ghost" size="sm" icon={<ClipboardPaste size={13} />} onClick={() => toast.info('Press Ctrl+V anywhere in this dialog to paste a reference image.')}>
                  Paste Tip
                </Button>
                {referenceImages.length > 0 && (
                  <Button variant="primary" size="sm" icon={<Sparkles size={13} />} onClick={handleAnalyzeImage} disabled={isAnalyzingImage}>
                    {isAnalyzingImage ? 'Analyzing…' : 'Analyze Image'}
                  </Button>
                )}
              </div>
            </div>

            {referenceImages.length > 0 && (
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                {referenceImages.map((img, i) => (
                  <div key={i} style={{ position: 'relative' }}>
                    <img
                      src={img}
                      alt={`Ref ${i + 1}`}
                      style={{ width: '82px', height: '82px', objectFit: 'cover', borderRadius: '8px', border: '1px solid var(--border-default)' }}
                    />
                    <button
                      type="button"
                      onClick={() => setReferenceImages((prev) => prev.filter((_, idx) => idx !== i))}
                      style={{
                        position: 'absolute',
                        top: '-6px',
                        right: '-6px',
                        width: '20px',
                        height: '20px',
                        borderRadius: '9999px',
                        background: 'var(--accent-danger)',
                        color: '#fff',
                        border: 'none',
                        cursor: 'pointer',
                        fontSize: '12px',
                      }}
                      aria-label="Remove reference image"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="studio-form-row">
            <div>
              <label className="bf-label" htmlFor="ch-body">Build / Age</label>
              <input id="ch-body" className="bf-input" value={body} onChange={(e) => setBody(e.target.value)} />
            </div>
            <div>
              <label className="bf-label" htmlFor="ch-face">Face & Hair</label>
              <input id="ch-face" className="bf-input" value={face} onChange={(e) => setFace(e.target.value)} />
            </div>
          </div>

          <div className="studio-form-row">
            <div>
              <label className="bf-label" htmlFor="ch-cloth">Outfit / Clothing</label>
              <input id="ch-cloth" className="bf-input" value={clothing} onChange={(e) => setClothing(e.target.value)} />
            </div>
            <div>
              <label className="bf-label" htmlFor="ch-acc">Accessories / Props</label>
              <input id="ch-acc" className="bf-input" value={accessories} onChange={(e) => setAccessories(e.target.value)} />
            </div>
          </div>

          <div className="studio-form-row">
            <div>
              <label className="bf-label" htmlFor="ch-colors">Color Palette (comma-separated)</label>
              <input id="ch-colors" className="bf-input" value={colors} onChange={(e) => setColors(e.target.value)} />
            </div>
            <div>
              <label className="bf-label" htmlFor="ch-feat">Distinguishing Features</label>
              <input id="ch-feat" className="bf-input" value={distinguishingFeatures} onChange={(e) => setDistinguishingFeatures(e.target.value)} />
            </div>
          </div>

          <div>
            <label className="bf-label" htmlFor="ch-pers">Personality / Posture</label>
            <input id="ch-pers" className="bf-input" value={personality} onChange={(e) => setPersonality(e.target.value)} />
          </div>

          {!editingId && activeProject && (
            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                fontSize: '13px',
                color: 'var(--text-primary)',
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={assignToActive}
                onChange={(e) => setAssignToActive(e.target.checked)}
              />
              Assign to active project: <strong>{activeProject.name}</strong>
            </label>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', borderTop: '1px solid var(--border-subtle)', paddingTop: '12px' }}>
            <Button variant="secondary" size="sm" onClick={() => setIsEditorOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" onClick={handleSave}>
              {editingId ? 'Save Changes' : 'Create Character'}
            </Button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title="Delete Character"
        message={`Delete "${deleteTarget?.name || ''}"? Existing scenes keep their generated prompts, but future @alias lookups won't include this profile.`}
        confirmLabel="Delete"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) {
            await deleteCharacter(deleteTarget.id);
            toast.success('Character deleted.');
          }
          setDeleteTarget(null);
        }}
      />
    </div>
  );
};

export default CharacterStudioPage;
