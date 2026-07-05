import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useUIStore } from '../../store/useUIStore';
import { useProjectStore } from '../../store/useProjectStore';
import { MessageSquare, Sun, Moon, Sparkles } from 'lucide-react';
import { useSettingsStore } from '../../store/useSettingsStore';

export const Header: React.FC = () => {
  const { activeProjectId, setActiveProjectId, activePage, copilotOpen, setCopilotOpen } = useUIStore();
  const { projects, loadProjects, activeProject, setActiveProject } = useProjectStore();
  const { settings, updateSettings } = useSettingsStore();
  const navigate = useNavigate();

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  const headerStyle: React.CSSProperties = {
    height: 'var(--header-height)',
    width: '100%',
    backgroundColor: 'var(--bg-secondary)',
    borderBottom: '1px solid var(--border-subtle)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '0 var(--space-lg)',
    zIndex: 10,
    flexShrink: 0,
  };

  const leftSectionStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--space-md)',
  };

  const rightSectionStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--space-md)',
  };

  const selectStyle: React.CSSProperties = {
    padding: '6px 12px',
    backgroundColor: 'var(--bg-tertiary)',
    border: '1px solid var(--border-subtle)',
    borderRadius: 'var(--radius-sm)',
    fontSize: 'var(--text-sm)',
    color: 'var(--text-primary)',
    cursor: 'pointer',
    outline: 'none',
  };

  const buttonStyle = (active: boolean): React.CSSProperties => ({
    display: 'inline-flex',
    alignItems: 'center',
    gap: 'var(--space-xs)',
    padding: '6px 12px',
    borderRadius: 'var(--radius-sm)',
    fontSize: 'var(--text-xs)',
    fontWeight: 500,
    backgroundColor: active ? 'var(--accent-primary)' : 'var(--bg-tertiary)',
    color: active ? '#ffffff' : 'var(--text-secondary)',
    border: `1px solid ${active ? 'var(--accent-primary)' : 'var(--border-subtle)'}`,
    boxShadow: active ? 'var(--shadow-glow)' : 'none',
    cursor: 'pointer',
    transition: 'all var(--duration-fast) var(--ease-default)',
  });

  const handleProjectChange = async (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    if (val === 'none') {
      setActiveProjectId(null);
      setActiveProject(null);
      navigate('/');
    } else {
      setActiveProjectId(val);
      const proj = projects.find((p) => p.id === val);
      if (proj) {
        setActiveProject(proj);
        // Retain the current sub-page context if active (e.g. scripts, storyboard, export)
        if (['storyboard', 'images', 'scripts', 'video', 'cinema', 'export'].includes(activePage)) {
          navigate(`/project/${val}/${activePage}`);
        } else {
          navigate(`/project/${val}/storyboard`);
        }
      }
    }
  };

  const toggleTheme = () => {
    const nextTheme = settings.ui.theme === 'dark' ? 'light' : 'dark';
    updateSettings((prev) => ({
      ...prev,
      ui: {
        ...prev.ui,
        theme: nextTheme,
      },
    }));
    document.documentElement.setAttribute('data-theme', nextTheme);
  };

  const getPageTitle = () => {
    const titles: Record<string, string> = {
      dashboard: 'Dashboard',
      ideas: 'Idea Generator',
      characters: 'Character Studio (Soul ID)',
      storyboard: 'Popcorn Storyboard',
      images: 'Image Prompt Studio',
      scripts: 'Script Writer',
      video: 'Video Prompt Studio',
      cinema: 'Cinema Studio Controls',
      export: 'Export & Production Dashboard',
      library: 'Prompt Library & Archive',
      settings: 'System Configuration',
    };
    return titles[activePage] || 'AI Studio';
  };

  return (
    <header style={headerStyle}>
      <div style={leftSectionStyle}>
        <h2 style={{ fontSize: 'var(--text-base)', fontWeight: 700, margin: 0 }}>
          {getPageTitle()}
        </h2>
        
        {projects.length > 0 && (
          <select
            value={activeProjectId || 'none'}
            onChange={handleProjectChange}
            style={selectStyle}
            onMouseEnter={(e) => e.currentTarget.style.borderColor = 'var(--border-hover)'}
            onMouseLeave={(e) => e.currentTarget.style.borderColor = 'var(--border-subtle)'}
          >
            <option value="none">Select active project...</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                🎬 {p.name}
              </option>
            ))}
          </select>
        )}
      </div>

      <div style={rightSectionStyle}>
        {/* Theme toggle */}
        <button
          onClick={toggleTheme}
          style={buttonStyle(false)}
          onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'var(--bg-hover)'}
          onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'var(--bg-tertiary)'}
          title="Toggle light/dark theme"
        >
          {settings.ui.theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
        </button>

        {/* AI Copilot Toggle */}
        <button
          onClick={() => setCopilotOpen(!copilotOpen)}
          style={buttonStyle(copilotOpen)}
          onMouseEnter={(e) => {
            if (!copilotOpen) e.currentTarget.style.backgroundColor = 'var(--bg-hover)';
          }}
          onMouseLeave={(e) => {
            if (!copilotOpen) e.currentTarget.style.backgroundColor = 'var(--bg-tertiary)';
          }}
        >
          <Sparkles size={14} />
          <span>Creative Copilot</span>
        </button>
      </div>
    </header>
  );
};
