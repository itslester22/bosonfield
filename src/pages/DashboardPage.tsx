import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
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
import { PlusCircle, Search, Video, Trash2, Copy, ArrowRight, UserCheck, Download, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { Platform } from '../types/settings';
import { exportProjectToFile, parseBackupFile } from '../utils/projectBackup';
import { db } from '../db/database';

export const DashboardPage: React.FC = () => {
  const { projects, isLoading, loadProjects, addProject, deleteProject, duplicateProject, setActiveProject } = useProjectStore();
  const { characters, loadCharacters } = useCharacterStore();
  const { setActiveProjectId, setActivePage } = useUIStore();
  
  const [searchQuery, setSearchQuery] = useState('');
  const [isWizardOpen, setIsWizardOpen] = useState(false);
  const [wizardStep, setWizardStep] = useState(1);
  const [isImporting, setIsImporting] = useState(false);
  const importInputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  // Wizard form state
  const [projName, setProjName] = useState('');
  const [projDesc, setProjDesc] = useState('');
  const [projPlatform, setProjPlatform] = useState<Platform>('tiktok');
  const [projCategory, setProjCategory] = useState('comedy');
  const [projTheme, setProjTheme] = useState('underdog');
  const [projToneSerious, setProjToneSerious] = useState(50);
  const [projToneDark, setProjToneDark] = useState(30);
  const [selectedCharIds, setSelectedCharIds] = useState<string[]>([]);

  useEffect(() => {
    loadProjects();
    loadCharacters();
    setActiveProjectId(null);
    setActiveProject(null);
    setActivePage('dashboard');
  }, [loadProjects, loadCharacters, setActiveProjectId, setActiveProject, setActivePage]);

  const handleCreateProject = async () => {
    if (!projName.trim()) {
      toast.error('Project Name is required.');
      return;
    }

    try {
      const id = await addProject({
        name: projName,
        description: projDesc,
        category: projCategory,
        theme: projTheme,
        tone: { serious: projToneSerious, dark: projToneDark },
        platform: projPlatform,
        characterIds: selectedCharIds,
        tags: [projPlatform, projCategory],
      });
      
      toast.success('Project created successfully!');
      setIsWizardOpen(false);
      
      // Reset Wizard state
      setProjName('');
      setProjDesc('');
      setProjPlatform('tiktok');
      setProjCategory('comedy');
      setProjTheme('underdog');
      setProjToneSerious(50);
      setProjToneDark(30);
      setSelectedCharIds([]);
      setWizardStep(1);

      // Open project workspace
      setActiveProjectId(id);
      setActivePage('storyboard');
      navigate(`/project/${id}/storyboard`);
    } catch (err) {
      console.error(err);
      toast.error('Failed to create project.');
    }
  };

  const handleOpenProject = (id: string) => {
    const proj = projects.find((p) => p.id === id);
    if (proj) {
      setActiveProjectId(id);
      setActivePage('storyboard');
      navigate(`/project/${id}/storyboard`);
    }
  };

  const handleToggleChar = (id: string) => {
    setSelectedCharIds((prev) =>
      prev.includes(id) ? prev.filter((cid) => cid !== id) : [...prev, id]
    );
  };

  // Export a single project to a .dsp file
  const handleExportProject = (e: React.MouseEvent, projectId: string) => {
    e.stopPropagation();
    const proj = projects.find((p) => p.id === projectId);
    if (!proj) return;
    const linkedChars = characters.filter((c) => proj.characterIds.includes(c.id));
    exportProjectToFile(proj, linkedChars);
    toast.success(`Exported "${proj.name}" as .dsp backup file!`);
  };

  // Import a project from a .dsp file
  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = ''; // reset so same file can be re-imported

    setIsImporting(true);
    toast.loading('Restoring project from backup file...');

    try {
      const backup = await parseBackupFile(file);
      if (!backup) throw new Error('Empty or invalid backup.');

      if (backup.project) {
        // Single-project restore — generate a fresh ID to avoid collisions
        const now = new Date();
        const newProjectId = `proj_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
        const restoredProject = {
          ...backup.project,
          id: newProjectId,
          name: `${backup.project.name} (Restored)`,
          createdAt: now,
          updatedAt: now,
          scenes: backup.project.scenes.map((s) => ({ ...s, projectId: newProjectId })),
        };
        await db.projects.put(restoredProject);

        // Restore characters (upsert — won't overwrite existing with same ID)
        if (backup.characters?.length) {
          for (const char of backup.characters) {
            const existing = await db.characters.get(char.id);
            if (!existing) await db.characters.put(char);
          }
        }

        await loadProjects();
        await loadCharacters();
        toast.dismiss();
        toast.success(`Project "${backup.project.name}" restored successfully!`);
      }
    } catch (err: any) {
      toast.dismiss();
      console.error(err);
      toast.error(`Import failed: ${err.message}`);
    } finally {
      setIsImporting(false);
    }
  };

  const filteredProjects = projects.filter((p) =>
    p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    p.category.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="animate-fade-in flex flex-col gap-lg w-full">
      {/* Welcome Banner */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: 'var(--space-lg)',
          borderRadius: 'var(--radius-lg)',
          background: 'linear-gradient(135deg, var(--accent-primary) 0%, #4a2ec2 100%)',
          color: 'white',
          boxShadow: 'var(--shadow-md)',
        }}
      >
        <div>
          <h1 style={{ color: 'white', marginBottom: 'var(--space-xs)' }}>Filmmaking Studio</h1>
          <p style={{ color: 'rgba(255, 255, 255, 0.8)', fontSize: 'var(--text-sm)', maxWidth: '500px' }}>
            Orchestrate your pre-production pipeline: script narration, generate cinematic prompts, maintain characters, and construct storyboards.
          </p>
        </div>
        <Button
          variant="success"
          size="lg"
          icon={<PlusCircle size={18} style={{ marginRight: '6px' }} />}
          onClick={() => {
            setWizardStep(1);
            setIsWizardOpen(true);
          }}
          style={{ color: 'var(--bg-primary)', fontWeight: 700 }}
        >
          New Project
        </Button>
      </div>

      {/* Projects list */}
      <div className="flex flex-col gap-md">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <h3>Active Projects</h3>
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-md)' }}>
            {/* Hidden file input for import */}
            <input
              ref={importInputRef}
              type="file"
              accept=".dsp,.json"
              style={{ display: 'none' }}
              onChange={handleImportFile}
            />
            <Button
              variant="secondary"
              size="sm"
              icon={<Upload size={14} style={{ marginRight: '4px' }} />}
              onClick={() => importInputRef.current?.click()}
              disabled={isImporting}
              title="Import a .dsp project backup file"
            >
              {isImporting ? 'Restoring...' : 'Import .dsp'}
            </Button>
            <Input
              type="text"
              placeholder="Search projects..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              icon={<Search size={16} />}
              style={{ marginBottom: 0, width: '220px' }}
            />
          </div>
        </div>

        {isLoading ? (
          <LoadingSpinner label="Loading projects..." />
        ) : filteredProjects.length === 0 ? (
          <div
            style={{
              padding: '48px',
              textAlign: 'center',
              border: '1px dashed var(--border-default)',
              borderRadius: 'var(--radius-md)',
              color: 'var(--text-secondary)',
            }}
          >
            <Video size={40} style={{ margin: '0 auto var(--space-md) auto', opacity: 0.3 }} />
            <h4>No projects found</h4>
            <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', marginBottom: 'var(--space-md)' }}>
              Create a project using the button above to begin your story.
            </p>
            <Button variant="secondary" onClick={() => setIsWizardOpen(true)}>Create Project</Button>
          </div>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
              gap: 'var(--space-md)',
            }}
          >
            {filteredProjects.map((p) => (
              <Card
                key={p.id}
                onClick={() => handleOpenProject(p.id)}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 'var(--space-sm)',
                  height: '100%',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <h4 style={{ fontSize: 'var(--text-base)', fontWeight: 600 }}>{p.name}</h4>
                  <Badge variant={p.status === 'completed' ? 'success' : 'info'}>
                    {p.status}
                  </Badge>
                </div>
                
                <p
                  style={{
                    fontSize: 'var(--text-xs)',
                    color: 'var(--text-secondary)',
                    flex: 1,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    display: '-webkit-box',
                    WebkitLineClamp: 3,
                    WebkitBoxOrient: 'vertical',
                  }}
                >
                  {p.description || 'No description provided.'}
                </p>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                  <Badge variant="secondary">{p.platform.replace('_', ' ')}</Badge>
                  <Badge variant="secondary">{p.category}</Badge>
                </div>

                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    borderTop: '1px solid var(--border-subtle)',
                    paddingTop: 'var(--space-sm)',
                    marginTop: 'var(--space-xs)',
                    fontSize: '11px',
                    color: 'var(--text-muted)',
                  }}
                >
                  <span>Updated: {p.updatedAt.toLocaleDateString()}</span>
                  
                  <div style={{ display: 'flex', gap: '4px' }}>
                    <button
                      onClick={(e) => handleExportProject(e, p.id)}
                      style={{ padding: '4px', color: 'var(--accent-primary)' }}
                      title="Export project as .dsp backup file"
                    >
                      <Download size={12} />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        duplicateProject(p.id);
                        toast.success('Project duplicated!');
                      }}
                      style={{ padding: '4px', color: 'var(--text-muted)' }}
                      title="Duplicate project"
                    >
                      <Copy size={12} />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        if (confirm('Are you sure you want to delete this project?')) {
                          deleteProject(p.id);
                          toast.success('Project deleted!');
                        }
                      }}
                      style={{ padding: '4px', color: 'var(--accent-danger)' }}
                      title="Delete project"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* New Project Wizard Modal */}
      <Modal
        isOpen={isWizardOpen}
        onClose={() => setIsWizardOpen(false)}
        title={`New Project Wizard (Step ${wizardStep} of 3)`}
      >
        {wizardStep === 1 && (
          <div className="flex flex-col gap-sm">
            <Input
              label="Project Name"
              placeholder="e.g. Skeleton's Awakening"
              value={projName}
              onChange={(e) => setProjName(e.target.value)}
            />
            <TextArea
              label="Description / Visual Concept"
              placeholder="Describe the core storyline or outline of your video concept..."
              value={projDesc}
              onChange={(e) => setProjDesc(e.target.value)}
              rows={4}
            />
            <Select
              label="Target Platform"
              value={projPlatform}
              onChange={(e) => setProjPlatform(e.target.value as Platform)}
              options={[
                { value: 'tiktok', label: 'TikTok Video (Vertical 9:16)' },
                { value: 'youtube_shorts', label: 'YouTube Shorts (Vertical 9:16)' },
                { value: 'instagram_reels', label: 'Instagram Reels (Vertical 9:16)' },
                { value: 'youtube', label: 'YouTube Widescreen (Horizontal 16:9)' },
                { value: 'custom', label: 'Custom Format' },
              ]}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 'var(--space-md)' }}>
              <Button
                variant="primary"
                onClick={() => setWizardStep(2)}
                icon={<ArrowRight size={14} style={{ marginLeft: '6px' }} />}
              >
                Continue
              </Button>
            </div>
          </div>
        )}

        {wizardStep === 2 && (
          <div className="flex flex-col gap-sm">
            <Select
              label="Content Category"
              value={projCategory}
              onChange={(e) => setProjCategory(e.target.value)}
              options={[
                { value: 'comedy', label: 'Comedy 😂' },
                { value: 'horror', label: 'Horror 👻' },
                { value: 'action', label: 'Action 💥' },
                { value: 'drama', label: 'Drama 🎭' },
                { value: 'scifi', label: 'Sci-Fi 🚀' },
                { value: 'fantasy', label: 'Fantasy 🧙' },
                { value: 'motivational', label: 'Motivational 🔥' },
                { value: 'ugc_ad', label: 'UGC Ad 📱' },
                { value: 'satisfying', label: 'Satisfying 😌' },
              ]}
            />
            <Select
              label="Story Theme"
              value={projTheme}
              onChange={(e) => setProjTheme(e.target.value)}
              options={[
                { value: 'underdog', label: 'Underdog Story (Nobody -> Hero)' },
                { value: 'revenge', label: 'Revenge Arc (Wronged -> Justice)' },
                { value: 'quest', label: 'Quest / Journey (Mission with hurdles)' },
                { value: 'redemption', label: 'Redemption Arc (Villain -> Savior)' },
                { value: 'coming_of_age', label: 'Coming of Age' },
                { value: 'transformation', label: 'Transformation (Becoming something new)' },
              ]}
            />

            {/* Tone Sliders */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-sm)', margin: 'var(--space-sm) 0' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 'var(--text-xs)' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Tone: Serious vs Playful</span>
                <strong>{projToneSerious}% Serious</strong>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                value={projToneSerious}
                onChange={(e) => setProjToneSerious(parseInt(e.target.value))}
                style={{ accentColor: 'var(--accent-primary)', width: '100%' }}
              />

              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 'var(--text-xs)', marginTop: 'var(--space-xs)' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Tone: Dark vs Light</span>
                <strong>{projToneDark}% Dark</strong>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                value={projToneDark}
                onChange={(e) => setProjToneDark(parseInt(e.target.value))}
                style={{ accentColor: 'var(--accent-primary)', width: '100%' }}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 'var(--space-md)' }}>
              <Button variant="secondary" onClick={() => setWizardStep(1)}>Back</Button>
              <Button
                variant="primary"
                onClick={() => setWizardStep(3)}
                icon={<ArrowRight size={14} style={{ marginLeft: '6px' }} />}
              >
                Continue
              </Button>
            </div>
          </div>
        )}

        {wizardStep === 3 && (
          <div className="flex flex-col gap-sm">
            <label style={{ fontSize: 'var(--text-xs)', fontWeight: 500, color: 'var(--text-secondary)' }}>
              Assign Characters (Soul ID)
            </label>
            
            {characters.length === 0 ? (
              <div
                style={{
                  padding: 'var(--space-md)',
                  border: '1px dashed var(--border-default)',
                  borderRadius: 'var(--radius-sm)',
                  textAlign: 'center',
                  color: 'var(--text-muted)',
                  fontSize: 'var(--text-xs)',
                }}
              >
                No characters created yet. You can proceed without characters, or create a character profile in the Character Studio.
              </div>
            ) : (
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 'var(--space-xs)',
                  maxHeight: '180px',
                  overflowY: 'auto',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 'var(--radius-sm)',
                  padding: 'var(--space-xs)',
                }}
              >
                {characters.map((c) => (
                  <div
                    key={c.id}
                    onClick={() => handleToggleChar(c.id)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 'var(--space-sm)',
                      padding: '8px',
                      borderRadius: 'var(--radius-sm)',
                      cursor: 'pointer',
                      backgroundColor: selectedCharIds.includes(c.id) ? 'var(--bg-active)' : 'transparent',
                      border: `1px solid ${selectedCharIds.includes(c.id) ? 'var(--accent-primary)' : 'transparent'}`,
                      transition: 'all var(--duration-fast)',
                    }}
                  >
                    <UserCheck size={16} style={{ color: selectedCharIds.includes(c.id) ? 'var(--accent-primary)' : 'var(--text-muted)' }} />
                    <div style={{ flex: 1 }}>
                      <strong style={{ fontSize: 'var(--text-xs)', display: 'block' }}>{c.name}</strong>
                      <span style={{ fontSize: '10px', color: 'var(--text-muted)' }}>@{c.alias}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 'var(--space-md)' }}>
              <Button variant="secondary" onClick={() => setWizardStep(2)}>Back</Button>
              <Button variant="primary" onClick={handleCreateProject}>
                Create Project
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
export default DashboardPage;
