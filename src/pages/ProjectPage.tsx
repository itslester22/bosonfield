import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useProjectStore } from '../store/useProjectStore';
import { useCharacterStore } from '../store/useCharacterStore';
import { useUIStore } from '../store/useUIStore';
import { Card } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { Badge } from '../components/common/Badge';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { Video, Film, Image, FileText, Clapperboard, Download, ArrowRight, User } from 'lucide-react';
import { toast } from 'sonner';

export const ProjectPage: React.FC = () => {
  const { projectId } = useParams<{ projectId: string }>();
  const { activeProject, loadProjectById, isLoading } = useProjectStore();
  const { characters, loadCharacters } = useCharacterStore();
  const { setActiveProjectId, setActivePage } = useUIStore();
  const navigate = useNavigate();

  useEffect(() => {
    if (projectId) {
      loadProjectById(projectId);
      loadCharacters();
      setActiveProjectId(projectId);
      setActivePage('project');
    }
  }, [projectId, loadProjectById, loadCharacters, setActiveProjectId, setActivePage]);

  if (isLoading) {
    return <LoadingSpinner label="Loading project workspace..." />;
  }

  if (!activeProject) {
    return (
      <div style={{ padding: '48px', textAlign: 'center' }}>
        <h4 style={{ color: 'var(--accent-danger)' }}>Project Not Found</h4>
        <p style={{ fontSize: 'var(--text-sm)' }}>The requested project ID does not exist or has been deleted.</p>
        <Link to="/" style={{ color: 'var(--accent-primary)', textDecoration: 'underline', marginTop: 'var(--space-md)', display: 'inline-block' }}>
          Back to Dashboard
        </Link>
      </div>
    );
  }

  const projectChars = characters.filter((c) => activeProject.characterIds.includes(c.id));

  const workspaceLinks = [
    { label: 'Storyboard', path: 'storyboard', desc: 'Decompose concepts and outline setting/action.', icon: <Film size={20} />, color: '#7c5cfc' },
    { label: 'Image Prompts', path: 'images', desc: 'Detail character layers and assembly prompts.', icon: <Image size={20} />, color: '#5c8cfc' },
    { label: 'Script Writer', path: 'scripts', desc: 'Draft narration, word length checks, and audio.', icon: <FileText size={20} />, color: '#4cdc8c' },
    { label: 'Video Prompts', path: 'video', desc: 'Select camera motions and details for clips.', icon: <Video size={20} />, color: '#fcb85c' },
    { label: 'Cinema Studio', path: 'cinema', desc: 'Virtual lens simulation and camera rigging.', icon: <Clapperboard size={20} />, color: '#5c8cfc' },
    { label: 'Master Export', path: 'export', desc: 'Check completion list and export assets bundle.', icon: <Download size={20} />, color: '#4cdc8c' },
  ];

  return (
    <div className="animate-fade-in flex flex-col gap-lg w-full">
      {/* Project Banner Header */}
      <div style={{ borderBottom: '1px solid var(--border-subtle)', paddingBottom: 'var(--space-md)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-sm)' }}>
          <h2 style={{ fontSize: 'var(--text-xl)', margin: 0 }}>🎬 Project: {activeProject.name}</h2>
          <Badge variant={activeProject.status === 'completed' ? 'success' : 'info'}>{activeProject.status}</Badge>
        </div>
        <p style={{ color: 'var(--text-secondary)', fontSize: 'var(--text-sm)', marginTop: 'var(--space-xs)' }}>
          {activeProject.description || 'No concept description provided yet. Brainstorm one in the Idea Generator page.'}
        </p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 'var(--space-xl)', alignItems: 'flex-start' }}>
        {/* Workspace Hub Modules */}
        <div className="flex flex-col gap-md">
          <h3>Production Control Panels</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 'var(--space-md)' }}>
            {workspaceLinks.map((link) => (
              <Card
                key={link.path}
                onClick={() => {
                  setActivePage(link.path);
                  navigate(`/project/${activeProject.id}/${link.path}`);
                }}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 'var(--space-xs)',
                  height: '100%',
                  position: 'relative',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    width: '38px',
                    height: '38px',
                    borderRadius: 'var(--radius-sm)',
                    backgroundColor: 'rgba(255,255,255,0.03)',
                    color: link.color,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginBottom: 'var(--space-xs)',
                  }}
                >
                  {link.icon}
                </div>
                <h4 style={{ fontSize: 'var(--text-base)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                  {link.label}
                  <ArrowRight size={14} style={{ opacity: 0.3 }} />
                </h4>
                <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>{link.desc}</p>
              </Card>
            ))}
          </div>
        </div>

        {/* Character Cast Sidebar */}
        <div className="flex flex-col gap-md">
          <h3>Character Cast</h3>
          <Card style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-sm)' }}>
            {projectChars.length === 0 ? (
              <div style={{ textAlign: 'center', padding: 'var(--space-md)', color: 'var(--text-muted)', fontSize: 'var(--text-xs)' }}>
                No characters assigned. Open Project Settings or Dashboard Wizard to link characters.
              </div>
            ) : (
              projectChars.map((c) => (
                <div
                  key={c.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 'var(--space-sm)',
                    paddingBottom: 'var(--space-sm)',
                    borderBottom: '1px solid var(--border-subtle)',
                  }}
                >
                  <div
                    style={{
                      width: '32px',
                      height: '32px',
                      borderRadius: '50%',
                      backgroundColor: 'var(--bg-active)',
                      color: 'var(--accent-primary)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <User size={16} />
                  </div>
                  <div>
                    <h5 style={{ fontSize: 'var(--text-xs)', margin: 0 }}>{c.name}</h5>
                    <span style={{ fontSize: '10px', color: 'var(--text-muted)' }}>@{c.alias}</span>
                  </div>
                </div>
              ))
            )}
          </Card>

          {/* Project Details specs */}
          <h3>Project Details</h3>
          <Card style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-xs)', fontSize: 'var(--text-xs)' }}>
            <div>Category: <strong>{activeProject.category}</strong></div>
            <div>Theme: <strong>{activeProject.theme}</strong></div>
            <div>Platform: <strong>{activeProject.platform.replace('_', ' ')}</strong></div>
            <div>Created: <strong>{activeProject.createdAt.toLocaleDateString()}</strong></div>
          </Card>
        </div>
      </div>
    </div>
  );
};
export default ProjectPage;
