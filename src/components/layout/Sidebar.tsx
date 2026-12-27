import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Download,
  Film,
  FolderKanban,
  Library,
  Lightbulb,
  MessageSquareText,
  Settings,
  Users,
  X,
} from 'lucide-react';
import { useUIStore } from '../../store/useUIStore';
import { useProjectStore } from '../../store/useProjectStore';

interface SidebarProps {
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ mobileOpen = false, onCloseMobile }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { sidebarCollapsed, setSidebarCollapsed, activeProjectId } = useUIStore();
  const { activeProject } = useProjectStore();

  const effectiveProjectId = activeProject?.id || activeProjectId;

  const go = (path: string) => {
    navigate(path);
    onCloseMobile?.();
  };

  const isStudioRoute =
    location.pathname.includes('/studio') ||
    location.pathname.includes('/storyboard') ||
    location.pathname.includes('/images') ||
    location.pathname.includes('/cinema') ||
    location.pathname.includes('/scripts') ||
    location.pathname.includes('/video');

  const isExportRoute = location.pathname.includes('/export');

  const NavItem: React.FC<{
    label: string;
    icon: React.ReactNode;
    active: boolean;
    onClick: () => void;
    title?: string;
  }> = ({ label, icon, active, onClick, title }) => (
    <button
      type="button"
      className={`nav-item ${active ? 'active' : ''}`}
      onClick={onClick}
      title={sidebarCollapsed ? title || label : undefined}
      style={{
        justifyContent: sidebarCollapsed && !mobileOpen ? 'center' : 'flex-start',
        padding: sidebarCollapsed && !mobileOpen ? '10px' : '9px 11px',
      }}
    >
      <span style={{ display: 'inline-flex', flexShrink: 0 }}>{icon}</span>
      {(!sidebarCollapsed || mobileOpen) && (
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {label}
        </span>
      )}
    </button>
  );

  return (
    <>
      {mobileOpen && (
        <div
          className="sidebar-backdrop"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}
      <aside
        className={`app-sidebar ${sidebarCollapsed ? 'collapsed' : ''} ${
          mobileOpen ? 'mobile-open' : ''
        }`}
        aria-label="Primary navigation"
      >
        {/* Brand */}
        <div
          style={{
            height: 'var(--header-height)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: sidebarCollapsed && !mobileOpen ? 'center' : 'space-between',
            padding: sidebarCollapsed && !mobileOpen ? '0 10px' : '0 14px',
            borderBottom: '1px solid var(--border-subtle)',
            flexShrink: 0,
          }}
        >
          <button
            type="button"
            onClick={() => go('/')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              background: 'transparent',
              border: 'none',
              padding: 0,
              cursor: 'pointer',
              color: 'var(--text-primary)',
              minWidth: 0,
            }}
            title="Bosonfield Home"
          >
            <div
              style={{
                width: '30px',
                height: '30px',
                borderRadius: '8px',
                background: 'linear-gradient(135deg, #e89b3c 0%, #c96f1d 100%)',
                color: '#120d05',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Clapperboard size={16} strokeWidth={2.3} />
            </div>
            {(!sidebarCollapsed || mobileOpen) && (
              <div style={{ textAlign: 'left', lineHeight: 1.15 }}>
                <div
                  className="font-display"
                  style={{ fontWeight: 700, fontSize: '15px', color: 'var(--text-primary)' }}
                >
                  Bosonfield
                </div>
                <div style={{ fontSize: '10.5px', color: 'var(--text-muted)' }}>
                  Pre-Production Studio
                </div>
              </div>
            )}
          </button>

          {mobileOpen && (
            <button
              type="button"
              className="bf-dialog-close"
              onClick={onCloseMobile}
              aria-label="Close navigation"
            >
              <X size={18} />
            </button>
          )}
        </div>

        {/* Navigation Links */}
        <nav
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: '10px 10px',
            display: 'flex',
            flexDirection: 'column',
            gap: '3px',
          }}
        >
          {(!sidebarCollapsed || mobileOpen) && (
            <div className="nav-section-label">Workspace</div>
          )}

          <NavItem
            label="Projects"
            icon={<FolderKanban size={17} />}
            active={location.pathname === '/'}
            onClick={() => go('/')}
          />
          <NavItem
            label="Idea / Script"
            icon={<Lightbulb size={17} />}
            active={location.pathname === '/ideas'}
            onClick={() => go('/ideas')}
          />
          <NavItem
            label="Cast (Soul ID)"
            icon={<Users size={17} />}
            active={location.pathname === '/characters'}
            onClick={() => go('/characters')}
          />

          {effectiveProjectId && (
            <>
              <div
                style={{
                  height: '1px',
                  backgroundColor: 'var(--border-subtle)',
                  margin: '10px 4px 6px',
                }}
              />
              {(!sidebarCollapsed || mobileOpen) && (
                <div
                  className="nav-section-label"
                  style={{
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {activeProject?.name || 'Active Project'}
                </div>
              )}
              <NavItem
                label="Scene Studio"
                icon={<Film size={17} />}
                active={isStudioRoute}
                onClick={() => go(`/project/${effectiveProjectId}/studio`)}
              />
              <NavItem
                label="Export & Checklist"
                icon={<Download size={17} />}
                active={isExportRoute}
                onClick={() => go(`/project/${effectiveProjectId}/export`)}
              />
            </>
          )}

          <div
            style={{
              height: '1px',
              backgroundColor: 'var(--border-subtle)',
              margin: '10px 4px 6px',
            }}
          />
          {(!sidebarCollapsed || mobileOpen) && (
            <div className="nav-section-label">Tools</div>
          )}
          <NavItem
            label="Prompt Library"
            icon={<Library size={17} />}
            active={location.pathname === '/library'}
            onClick={() => go('/library')}
          />
          <NavItem
            label="AI Copilot"
            icon={<MessageSquareText size={17} />}
            active={location.pathname === '/chat'}
            onClick={() => go('/chat')}
          />
          <NavItem
            label="Settings"
            icon={<Settings size={17} />}
            active={location.pathname === '/settings'}
            onClick={() => go('/settings')}
          />
        </nav>

        {/* Collapse Button (Desktop) */}
        <div
          className="hide-on-mobile"
          style={{
            borderTop: '1px solid var(--border-subtle)',
            padding: '8px 10px',
            flexShrink: 0,
          }}
        >
          <button
            type="button"
            className="nav-item"
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            style={{
              justifyContent: sidebarCollapsed ? 'center' : 'space-between',
              padding: '8px 10px',
              fontSize: '12.5px',
            }}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {!sidebarCollapsed && <span>Collapse</span>}
            {sidebarCollapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
          </button>
        </div>
      </aside>
    </>
  );
};
