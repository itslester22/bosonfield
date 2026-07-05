import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useUIStore } from '../../store/useUIStore';
import { useProjectStore } from '../../store/useProjectStore';
import {
  LayoutDashboard,
  Lightbulb,
  User,
  Film,
  Image,
  FileText,
  Video,
  Clapperboard,
  Download,
  Library,
  Settings,
  ChevronLeft,
  ChevronRight,
  FlameKindling,
  MessageSquare,
} from 'lucide-react';

export const Sidebar: React.FC = () => {
  const { sidebarCollapsed, setSidebarCollapsed, activeProjectId, activePage, setActivePage } = useUIStore();
  const { activeProject } = useProjectStore();
  const navigate = useNavigate();

  const containerStyle: React.CSSProperties = {
    width: sidebarCollapsed ? 'var(--sidebar-collapsed)' : 'var(--sidebar-width)',
    height: '100%',
    backgroundColor: 'var(--bg-secondary)',
    borderRight: '1px solid var(--border-subtle)',
    display: 'flex',
    flexDirection: 'column',
    transition: 'width var(--duration-normal) var(--ease-default)',
    overflowY: 'auto',
    overflowX: 'hidden',
    position: 'relative',
  };

  const logoSectionStyle: React.CSSProperties = {
    padding: 'var(--space-md)',
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--space-sm)',
    borderBottom: '1px solid var(--border-subtle)',
    minHeight: 'var(--header-height)',
  };

  const navSectionStyle: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
    padding: 'var(--space-sm)',
    flex: 1,
  };

  const labelStyle: React.CSSProperties = {
    fontSize: '10px',
    fontWeight: 700,
    color: 'var(--text-muted)',
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
    margin: 'var(--space-sm) 0 4px var(--space-sm)',
    display: sidebarCollapsed ? 'none' : 'block',
  };

  const itemStyle = (isActive: boolean): React.CSSProperties => ({
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--space-md)',
    padding: '10px 14px',
    borderRadius: 'var(--radius-sm)',
    fontSize: 'var(--text-sm)',
    fontWeight: isActive ? 600 : 500,
    color: isActive ? 'var(--text-primary)' : 'var(--text-secondary)',
    backgroundColor: isActive ? 'var(--bg-active)' : 'transparent',
    borderLeft: isActive ? '3px solid var(--accent-primary)' : '3px solid transparent',
    transition: 'all var(--duration-fast) var(--ease-default)',
    whiteSpace: 'nowrap',
    cursor: 'pointer',
  });

  const toggleButtonStyle: React.CSSProperties = {
    position: 'absolute',
    bottom: 'var(--space-md)',
    right: 'var(--space-md)',
    width: '28px',
    height: '28px',
    borderRadius: 'var(--radius-sm)',
    backgroundColor: 'var(--bg-tertiary)',
    border: '1px solid var(--border-subtle)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: 'var(--text-secondary)',
    cursor: 'pointer',
  };

  const mainNav = [
    { to: '/', label: 'Dashboard', icon: <LayoutDashboard size={18} />, page: 'dashboard' },
    { to: '/ideas', label: 'Idea Generator', icon: <Lightbulb size={18} />, page: 'ideas' },
    { to: '/characters', label: 'Character Studio', icon: <User size={18} />, page: 'characters' },
    { to: '/chat', label: 'AI Chat', icon: <MessageSquare size={18} />, page: 'chat' },
  ];

  const projectNav = activeProjectId
    ? [
        { to: `/project/${activeProjectId}/storyboard`, label: 'Storyboard', icon: <Film size={18} />, page: 'storyboard' },
        { to: `/project/${activeProjectId}/images`, label: 'Image Prompts', icon: <Image size={18} />, page: 'images' },
        { to: `/project/${activeProjectId}/scripts`, label: 'Script Writer', icon: <FileText size={18} />, page: 'scripts' },
        { to: `/project/${activeProjectId}/video`, label: 'Video Prompts', icon: <Video size={18} />, page: 'video' },
        { to: `/project/${activeProjectId}/cinema`, label: 'Cinema Studio', icon: <Clapperboard size={18} />, page: 'cinema' },
        { to: `/project/${activeProjectId}/export`, label: 'Export', icon: <Download size={18} />, page: 'export' },
      ]
    : [];

  const secondaryNav = [
    { to: '/library', label: 'Prompt Library', icon: <Library size={18} />, page: 'library' },
    { to: '/settings', label: 'Settings', icon: <Settings size={18} />, page: 'settings' },
  ];

  const handleMouseEnter = (e: React.MouseEvent<HTMLAnchorElement>, isActive: boolean) => {
    if (!isActive) {
      e.currentTarget.style.backgroundColor = 'var(--bg-hover)';
      e.currentTarget.style.color = 'var(--text-primary)';
    }
  };

  const handleMouseLeave = (e: React.MouseEvent<HTMLAnchorElement>, isActive: boolean) => {
    if (!isActive) {
      e.currentTarget.style.backgroundColor = 'transparent';
      e.currentTarget.style.color = 'var(--text-secondary)';
    }
  };

  return (
    <div style={containerStyle}>
      <div style={logoSectionStyle}>
        <div
          style={{
            backgroundColor: 'var(--accent-primary)',
            color: 'white',
            width: '32px',
            height: '32px',
            borderRadius: 'var(--radius-sm)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: 'var(--shadow-glow)',
            flexShrink: 0,
          }}
        >
          <FlameKindling size={20} />
        </div>
        {!sidebarCollapsed && (
          <span style={{ fontWeight: 700, fontSize: '15px', color: 'var(--text-primary)', whiteSpace: 'nowrap' }}>
            Director Studio
          </span>
        )}
      </div>

      <nav style={navSectionStyle}>
        {/* Main Navigation */}
        {mainNav.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={() => setActivePage(item.page)}
            style={({ isActive }) => itemStyle(isActive)}
            onMouseEnter={(e) => handleMouseEnter(e, activePage === item.page)}
            onMouseLeave={(e) => handleMouseLeave(e, activePage === item.page)}
          >
            {item.icon}
            {!sidebarCollapsed && <span>{item.label}</span>}
          </NavLink>
        ))}

        {/* Active Project Navigation */}
        {activeProjectId && projectNav.length > 0 && (
          <>
            <span style={labelStyle}>
              {activeProject ? activeProject.name : 'Active Project'}
            </span>
            {projectNav.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setActivePage(item.page)}
                style={({ isActive }) => itemStyle(isActive)}
                onMouseEnter={(e) => handleMouseEnter(e, activePage === item.page)}
                onMouseLeave={(e) => handleMouseLeave(e, activePage === item.page)}
              >
                {item.icon}
                {!sidebarCollapsed && <span>{item.label}</span>}
              </NavLink>
            ))}
          </>
        )}

        <div style={{ flexGrow: 1 }} />

        {/* Bottom Navigation */}
        <span style={labelStyle}>Tools</span>
        {secondaryNav.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={() => setActivePage(item.page)}
            style={({ isActive }) => itemStyle(isActive)}
            onMouseEnter={(e) => handleMouseEnter(e, activePage === item.page)}
            onMouseLeave={(e) => handleMouseLeave(e, activePage === item.page)}
          >
            {item.icon}
            {!sidebarCollapsed && <span>{item.label}</span>}
          </NavLink>
        ))}

        {/* Collapse toggle */}
        <div style={{ height: '50px' }} />
      </nav>

      <button
        onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
        style={toggleButtonStyle}
        onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'var(--bg-hover)'}
        onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'var(--bg-tertiary)'}
      >
        {sidebarCollapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
      </button>
    </div>
  );
};
