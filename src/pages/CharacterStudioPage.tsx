import React, { useState, useEffect } from 'react';
import { useCharacterStore } from '../store/useCharacterStore';
import { useUIStore } from '../store/useUIStore';
import { Card } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { Input } from '../components/common/Input';
import { TextArea } from '../components/common/TextArea';
import { Modal } from '../components/common/Modal';
import { Badge } from '../components/common/Badge';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { User, Plus, Sparkles, Trash2, Edit2, Upload, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';
import { aiClient } from '../api/client';

export const CharacterStudioPage: React.FC = () => {
  const { characters, isLoading, loadCharacters, addCharacter, updateCharacter, deleteCharacter } = useCharacterStore();
  const { setActivePage } = useUIStore();

  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Form State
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
  
  // Raw AI parsing text
  const [aiRawInput, setAiRawInput] = useState('');
  const [isAIParsing, setIsAIParsing] = useState(false);

  useEffect(() => {
    loadCharacters();
    setActivePage('characters');
  }, [loadCharacters, setActivePage]);

  const handleOpenNew = () => {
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
    setIsEditorOpen(true);
  };

  const handleOpenEdit = (id: string) => {
    const char = characters.find((c) => c.id === id);
    if (!char) return;
    
    setEditingId(id);
    setName(char.name);
    setAlias(char.alias);
    setBody(char.appearance.body);
    setFace(char.appearance.face);
    setClothing(char.appearance.clothing);
    setAccessories(char.appearance.accessories);
    setColors(char.appearance.colors.join(', '));
    setDistinguishingFeatures(char.appearance.distinguishingFeatures);
    setPersonality(char.personality);
    setReferenceImages(char.referenceImages || []);
    setAiRawInput('');
    setIsEditorOpen(true);
  };

  const handleSave = async () => {
    if (!name.trim()) {
      toast.error('Character Name is required.');
      return;
    }
    if (!alias.trim()) {
      toast.error('Mention Alias is required.');
      return;
    }

    const appearance = {
      body,
      face,
      clothing,
      accessories,
      colors: colors.split(',').map((c) => c.trim()).filter(Boolean),
      distinguishingFeatures,
    };

    try {
      if (editingId) {
        await updateCharacter(editingId, {
          name,
          alias: alias.toLowerCase().replace(/[^a-z0-9]/g, ''),
          description: body || name,
          appearance,
          personality,
          referenceImages,
        });
        toast.success('Character profile updated!');
      } else {
        await addCharacter({
          name,
          alias: alias.toLowerCase().replace(/[^a-z0-9]/g, ''),
          description: body || name,
          appearance,
          personality,
          referenceImages,
          variants: [],
        });
        toast.success('Character profile created!');
      }
      setIsEditorOpen(false);
    } catch (err) {
      console.error(err);
      toast.error('Failed to save character.');
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;

    Array.from(files).forEach((file) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        setReferenceImages((prev) => [...prev, reader.result as string]);
        toast.success('Reference image loaded successfully!');
      };
      reader.readAsDataURL(file);
    });
  };

  const [isAnalyzingImage, setIsAnalyzingImage] = useState(false);

  const handleAIImageAnalysis = async () => {
    if (referenceImages.length === 0) {
      toast.error('Please upload at least one character reference image first.');
      return;
    }

    setIsAnalyzingImage(true);
    toast.loading('Analyzing character reference image details...');

    try {
      const structured = await aiClient.analyzeCharacterImage(referenceImages[0]);
      setName(structured.name || '');
      setAlias(structured.alias || '');
      setBody(structured.appearance?.body || '');
      setFace(structured.appearance?.face || '');
      setClothing(structured.appearance?.clothing || '');
      setAccessories(structured.appearance?.accessories || '');
      setColors(structured.appearance?.colors?.join(', ') || '');
      setDistinguishingFeatures(structured.appearance?.distinguishingFeatures || '');
      setPersonality(structured.personality || '');
      
      toast.dismiss();
      toast.success('Reference image analyzed! Form populated successfully.');
    } catch (err: any) {
      toast.dismiss();
      console.error(err);
      toast.error(`Image analysis failed: ${err.message || 'Unknown error'}`);
    } finally {
      setIsAnalyzingImage(false);
    }
  };

  const handleAIParsing = async () => {
    const rawClean = aiRawInput.trim();
    if (!rawClean) {
      toast.error('Please enter a description for the AI to parse.');
      return;
    }

    setIsAIParsing(true);
    try {
      const structured = await aiClient.generateCharacter(rawClean);
      setName(structured.name || '');
      setAlias(structured.alias || '');
      setBody(structured.appearance?.body || '');
      setFace(structured.appearance?.face || '');
      setClothing(structured.appearance?.clothing || '');
      setAccessories(structured.appearance?.accessories || '');
      setColors(structured.appearance?.colors?.join(', ') || '');
      setDistinguishingFeatures(structured.appearance?.distinguishingFeatures || '');
      setPersonality(structured.personality || '');
      
      toast.success('AI successfully structured your character details!');
    } catch (err: any) {
      console.error(err);
      toast.error(`AI structuring failed: ${err.message || 'Unknown error'}`);
    } finally {
      setIsAIParsing(false);
    }
  };

  return (
    <div className="animate-fade-in flex flex-col gap-lg w-full">
      <div
        style={{
          borderBottom: '1px solid var(--border-subtle)',
          paddingBottom: 'var(--space-md)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <div>
          <h2 style={{ fontSize: 'var(--text-xl)' }}>👤 Character Studio (Soul ID)</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: 'var(--text-sm)', marginTop: 'var(--space-xs)' }}>
            Design consistent character profiles with visual specifications to auto-inject into your generation prompts.
          </p>
        </div>
        <Button variant="primary" onClick={handleOpenNew} icon={<Plus size={16} style={{ marginRight: '4px' }} />}>
          Create Character
        </Button>
      </div>

      {isLoading ? (
        <LoadingSpinner label="Loading characters..." />
      ) : characters.length === 0 ? (
        <div
          style={{
            padding: '64px',
            textAlign: 'center',
            border: '1px dashed var(--border-default)',
            borderRadius: 'var(--radius-md)',
            color: 'var(--text-muted)',
          }}
        >
          <User size={40} style={{ margin: '0 auto var(--space-md) auto', opacity: 0.3 }} />
          <h4>No characters designed yet</h4>
          <p style={{ fontSize: 'var(--text-xs)', marginBottom: 'var(--space-md)' }}>
            Create consistent identities to unlock automatic character prompt insertion in all scenes.
          </p>
          <Button variant="secondary" onClick={handleOpenNew}>Create Character</Button>
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))',
            gap: 'var(--space-md)',
          }}
        >
          {characters.map((c) => (
            <Card
              key={c.id}
              hoverable={false}
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 'var(--space-sm)',
                padding: 'var(--space-lg)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <h4 style={{ fontSize: 'var(--text-base)', fontWeight: 600 }}>{c.name}</h4>
                  <Badge variant="primary">@{c.alias}</Badge>
                </div>
                <div style={{ display: 'flex', gap: '4px' }}>
                  <button
                    onClick={() => handleOpenEdit(c.id)}
                    style={{ padding: '4px', color: 'var(--text-secondary)' }}
                    title="Edit character profile"
                  >
                    <Edit2 size={14} />
                  </button>
                  <button
                    onClick={() => {
                      if (confirm('Are you sure you want to delete this character?')) {
                        deleteCharacter(c.id);
                        toast.success('Character profile deleted.');
                      }
                    }}
                    style={{ padding: '4px', color: 'var(--accent-danger)' }}
                    title="Delete character profile"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>

              {/* Reference Images Gallery */}
              {c.referenceImages && c.referenceImages.length > 0 && (
                <div style={{ display: 'flex', gap: 'var(--space-xs)', overflowX: 'auto', padding: '2px 0' }}>
                  {c.referenceImages.map((img, idx) => (
                    <img
                      key={idx}
                      src={img}
                      alt={`${c.name} ref ${idx}`}
                      style={{
                        width: '50px',
                        height: '50px',
                        objectFit: 'cover',
                        borderRadius: 'var(--radius-sm)',
                        border: '1px solid var(--border-subtle)',
                      }}
                    />
                  ))}
                </div>
              )}

              <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}>
                <strong>Concept Summary:</strong> {c.description}
              </p>

              <div
                style={{
                  backgroundColor: 'var(--bg-primary)',
                  padding: 'var(--space-sm)',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <span style={{ fontSize: '10px', fontWeight: 600, color: 'var(--accent-secondary)', textTransform: 'uppercase', display: 'block', marginBottom: '2px' }}>
                  Prompt Snippet (Injected Layer):
                </span>
                <span style={{ fontSize: '11px', color: 'var(--text-primary)', fontFamily: 'var(--font-mono)' }}>
                  {c.promptSnippet}
                </span>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Editor Modal */}
      <Modal
        isOpen={isEditorOpen}
        onClose={() => setIsEditorOpen(false)}
        title={editingId ? 'Edit Character Profile' : 'Design New Character'}
        size="lg"
      >
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-lg)' }}>
          {/* Form inputs */}
          <div className="flex flex-col gap-sm">
            <Input
              label="Character Name"
              placeholder="e.g. Sir Edward the Skeleton"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <Input
              label="Mention Alias (lowercase tag)"
              placeholder="e.g. skeleton"
              value={alias}
              onChange={(e) => setAlias(e.target.value)}
              helperText="Summon in scene prompts using @alias tag"
            />
            
            <h4 style={{ fontSize: 'var(--text-xs)', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '4px', marginTop: 'var(--space-sm)' }}>
              Appearance Elements
            </h4>
            
            <Input
              label="Body & Age"
              placeholder="e.g. tall, slender skeleton frame"
              value={body}
              onChange={(e) => setBody(e.target.value)}
            />
            <Input
              label="Face & Head"
              placeholder="e.g. white skull, glowing blue eye sockets"
              value={face}
              onChange={(e) => setFace(e.target.value)}
            />
            <Input
              label="Clothing"
              placeholder="e.g. tattered black hooded cloak"
              value={clothing}
              onChange={(e) => setClothing(e.target.value)}
            />
            <Input
              label="Accessories & Weapons"
              placeholder="e.g. rusted iron longsword sheathed at back"
              value={accessories}
              onChange={(e) => setAccessories(e.target.value)}
            />
            <Input
              label="Main Color Scheme"
              placeholder="e.g. black, blue, silver"
              value={colors}
              onChange={(e) => setColors(e.target.value)}
              helperText="Comma separated values"
            />
            <Input
              label="Distinguishing Features"
              placeholder="e.g. blue ethereal flame trails from eye sockets"
              value={distinguishingFeatures}
              onChange={(e) => setDistinguishingFeatures(e.target.value)}
            />
            
            <TextArea
              label="Personality Traits"
              placeholder="e.g. quiet, noble, fiercely loyal"
              value={personality}
              onChange={(e) => setPersonality(e.target.value)}
              rows={2}
            />
          </div>

          {/* AI Helper + Image Uploader Sidebar */}
          <div className="flex flex-col gap-md">
            {/* AI Generator Panel */}
            <Card style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-xs)' }}>
              <h4 style={{ fontSize: 'var(--text-sm)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Sparkles size={14} style={{ color: 'var(--accent-primary)' }} />
                AI Auto-Structure Profile
              </h4>
              <p style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                Type a raw character outline, and AI will map it to body, clothing, accessories, and colors.
              </p>
              <TextArea
                placeholder="e.g. Sir Edward is a tall skeleton warrior. He wears a hood made of tattered dark fabric and carries a rusty iron sword. His eye sockets glow with an intense, magical cyan flame..."
                value={aiRawInput}
                onChange={(e) => setAiRawInput(e.target.value)}
                disabled={isAIParsing}
                rows={4}
                style={{ fontSize: 'var(--text-xs)' }}
              />
              <Button
                variant="primary"
                onClick={handleAIParsing}
                disabled={!aiRawInput.trim() || isAIParsing}
                size="sm"
              >
                {isAIParsing ? <LoadingSpinner size="sm" /> : 'Parse with AI'}
              </Button>
            </Card>

            {/* Reference Image Uploader */}
            <Card style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-sm)' }}>
              <h4 style={{ fontSize: 'var(--text-sm)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Upload size={14} style={{ color: 'var(--accent-secondary)' }} />
                Reference Images
              </h4>
              
              <div
                style={{
                  border: '2px dashed var(--border-default)',
                  borderRadius: 'var(--radius-sm)',
                  padding: 'var(--space-md)',
                  textAlign: 'center',
                  cursor: 'pointer',
                  position: 'relative',
                }}
                onMouseEnter={(e) => e.currentTarget.style.borderColor = 'var(--accent-secondary)'}
                onMouseLeave={(e) => e.currentTarget.style.borderColor = 'var(--border-default)'}
              >
                <input
                  type="file"
                  multiple
                  accept="image/*"
                  onChange={handleImageUpload}
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    width: '100%',
                    height: '100%',
                    opacity: 0,
                    cursor: 'pointer',
                  }}
                />
                <Upload size={20} style={{ margin: '0 auto 6px auto', color: 'var(--text-muted)' }} />
                <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)', display: 'block' }}>
                  Click or drag images to upload
                </span>
                <span style={{ fontSize: '9px', color: 'var(--text-muted)', display: 'block', marginTop: '2px' }}>
                  Supports PNG, JPG, WebP
                </span>
              </div>

              {/* Uploaded Images Preview */}
              {referenceImages.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-sm)' }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-xs)' }}>
                    {referenceImages.map((img, idx) => (
                      <div key={idx} style={{ position: 'relative' }}>
                        <img
                          src={img}
                          alt="preview"
                          style={{ width: '48px', height: '48px', objectFit: 'cover', borderRadius: 'var(--radius-sm)' }}
                        />
                        <button
                          onClick={() => setReferenceImages((prev) => prev.filter((_, i) => i !== idx))}
                          style={{
                            position: 'absolute',
                            top: '-4px',
                            right: '-4px',
                            backgroundColor: 'var(--accent-danger)',
                            color: 'white',
                            borderRadius: '50%',
                            width: '14px',
                            height: '14px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '8px',
                            border: 'none',
                            cursor: 'pointer',
                          }}
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>

                  <Button
                    variant="secondary"
                    onClick={handleAIImageAnalysis}
                    disabled={isAnalyzingImage}
                    size="sm"
                    fullWidth
                  >
                    {isAnalyzingImage ? <LoadingSpinner size="sm" /> : <Sparkles size={12} style={{ marginRight: '4px' }} />}
                    Analyze Image with AI
                  </Button>
                </div>
              )}
            </Card>
          </div>
        </div>

        {/* Modal actions */}
        <div style={{ borderTop: '1px solid var(--border-subtle)', padding: 'var(--space-md)', display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-sm)', marginTop: 'var(--space-lg)' }}>
          <Button variant="secondary" onClick={() => setIsEditorOpen(false)}>Cancel</Button>
          <Button variant="primary" onClick={handleSave}>
            Save Character Profile
          </Button>
        </div>
      </Modal>
    </div>
  );
};
export default CharacterStudioPage;
