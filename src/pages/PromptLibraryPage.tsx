import React, { useEffect, useState } from 'react';
import { useProjectStore } from '../store/useProjectStore';
import { useUIStore } from '../store/useUIStore';
import { Card } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { Input } from '../components/common/Input';
import { Select } from '../components/common/Select';
import { Badge } from '../components/common/Badge';
import { CopyButton } from '../components/common/CopyButton';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { Library, Search, Copy, FolderOpen } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';

interface LibraryPromptItem {
  id: string;
  text: string;
  type: 'Image Prompt' | 'Video Prompt (Veo)' | 'Script Narration';
  projectName: string;
  projectId: string;
  sceneNumber: number;
}

export const PromptLibraryPage: React.FC = () => {
  const { projects, loadProjects, isLoading } = useProjectStore();
  const { setActiveProjectId, setActivePage } = useUIStore();
  const navigate = useNavigate();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedType, setSelectedType] = useState('all');
  const [selectedProjectId, setSelectedProjectId] = useState('all');

  useEffect(() => {
    loadProjects();
    setActivePage('library');
  }, [loadProjects, setActivePage]);

  // Extract all prompts from projects
  const allPrompts: LibraryPromptItem[] = [];
  projects.forEach((proj) => {
    proj.scenes.forEach((s) => {
      if (s.imagePrompt && s.imagePrompt.assembledPrompt) {
        allPrompts.push({
          id: s.imagePrompt.id,
          text: s.imagePrompt.assembledPrompt,
          type: 'Image Prompt',
          projectName: proj.name,
          projectId: proj.id,
          sceneNumber: s.sceneNumber,
        });
      }
      if (s.videoPrompt && s.videoPrompt.veoPrompt) {
        allPrompts.push({
          id: s.videoPrompt.id,
          text: s.videoPrompt.veoPrompt,
          type: 'Video Prompt (Veo)',
          projectName: proj.name,
          projectId: proj.id,
          sceneNumber: s.sceneNumber,
        });
      }
      if (s.script && s.script.narration) {
        allPrompts.push({
          id: s.script.id,
          text: s.script.narration,
          type: 'Script Narration',
          projectName: proj.name,
          projectId: proj.id,
          sceneNumber: s.sceneNumber,
        });
      }
    });
  });

  const filtered = allPrompts.filter((item) => {
    const matchesSearch = item.text.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.projectName.toLowerCase().includes(searchQuery.toLowerCase());
      
    const matchesType = selectedType === 'all' || item.type === selectedType;
    const matchesProj = selectedProjectId === 'all' || item.projectId === selectedProjectId;
    
    return matchesSearch && matchesType && matchesProj;
  });

  const handleOpenWorkspace = (pid: string) => {
    setActiveProjectId(pid);
    setActivePage('storyboard');
    navigate(`/project/${pid}/storyboard`);
  };

  return (
    <div className="animate-fade-in flex flex-col gap-lg w-full" style={{ paddingBottom: 'var(--space-2xl)' }}>
      {/* Header */}
      <div style={{ borderBottom: '1px solid var(--border-subtle)', paddingBottom: 'var(--space-md)' }}>
        <h2 style={{ fontSize: 'var(--text-xl)' }}>📚 Prompt Library & Archives</h2>
        <p style={{ color: 'var(--text-secondary)', fontSize: 'var(--text-sm)', marginTop: 'var(--space-xs)' }}>
          Browse, search, and reuse generated prompts and scripts across all projects.
        </p>
      </div>

      {/* Filter Row */}
      <Card style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: 'var(--space-md)', alignItems: 'center' }}>
        <Input
          placeholder="Search prompt contents..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          icon={<Search size={16} />}
          style={{ marginBottom: 0 }}
        />
        
        <Select
          value={selectedType}
          onChange={(e) => setSelectedType(e.target.value)}
          options={[
            { value: 'all', label: 'All Prompt Types' },
            { value: 'Image Prompt', label: 'Image Prompts Only' },
            { value: 'Video Prompt (Veo)', label: 'Video Prompts Only' },
            { value: 'Script Narration', label: 'Scripts Only' },
          ]}
          style={{ marginBottom: 0 }}
        />

        <Select
          value={selectedProjectId}
          onChange={(e) => setSelectedProjectId(e.target.value)}
          options={[
            { value: 'all', label: 'All Projects' },
            ...projects.map((p) => ({ value: p.id, label: p.name })),
          ]}
          style={{ marginBottom: 0 }}
        />
      </Card>

      {/* Prompts list */}
      {isLoading ? (
        <LoadingSpinner label="Querying prompt database..." />
      ) : filtered.length === 0 ? (
        <div
          style={{
            padding: '64px',
            textAlign: 'center',
            border: '1px dashed var(--border-default)',
            borderRadius: 'var(--radius-md)',
            color: 'var(--text-muted)',
          }}
        >
          <Library size={36} style={{ margin: '0 auto var(--space-sm) auto', opacity: 0.3 }} />
          <h4>No prompts found</h4>
          <p style={{ fontSize: 'var(--text-xs)' }}>Search query or filter parameters returned empty.</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-sm)' }}>
          {filtered.map((item) => (
            <Card
              key={item.id}
              hoverable={false}
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 'var(--space-xs)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '4px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Badge variant={item.type === 'Image Prompt' ? 'primary' : (item.type === 'Script Narration' ? 'success' : 'info')}>
                    {item.type}
                  </Badge>
                  <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                    Project: <strong>{item.projectName}</strong> (Scene {item.sceneNumber})
                  </span>
                </div>
                
                <div style={{ display: 'flex', gap: '6px' }}>
                  <button
                    onClick={() => handleOpenWorkspace(item.projectId)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      padding: '4px 8px',
                      borderRadius: 'var(--radius-sm)',
                      fontSize: '10px',
                      backgroundColor: 'var(--bg-tertiary)',
                      color: 'var(--text-secondary)',
                      cursor: 'pointer',
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'var(--bg-hover)'}
                    onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'var(--bg-tertiary)'}
                  >
                    <FolderOpen size={10} />
                    Open Workspace
                  </button>
                  <CopyButton text={item.text} label={item.type} size="sm" />
                </div>
              </div>

              <div
                style={{
                  fontSize: 'var(--text-sm)',
                  lineHeight: 1.5,
                  color: 'var(--text-primary)',
                  fontFamily: 'var(--font-mono)',
                  paddingTop: 'var(--space-xs)',
                  whiteSpace: 'pre-wrap',
                }}
              >
                {item.text}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};
export default PromptLibraryPage;
