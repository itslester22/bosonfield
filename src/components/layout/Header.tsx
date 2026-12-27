import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  ChevronRight,
  Menu,
  MessageSquareText,
  Moon,
  Search,
  Sun,
} from 'lucide-react';
import { useUIStore } from '../../store/useUIStore';
import { useProjectStore } from '../../store/useProjectStore';
import { useSettingsStore } from '../../store/useSettingsStore';
import { Button } from '../common/Button';

interface HeaderProps {
  onOpenMobileMenu?: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onOpenMobileMenu }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { copilotOpen, setCopilotOpen } = useUIStore();
  const { activeProject } = useProjectStore();
  const { settings, updateSettings } = useSettingsStore();

  const toggleTheme = () => {
    const next = settings.ui.theme === 'dark' ? 'light' : 'dark';
    updateSettings((prev) => ({ ...prev, ui: { ...prev.ui, theme: next } }));
  };

  const openCommandPalette = () => {
    window.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true })
    );
  };

  const routeLabel = (() => {
    const p = location.pathname;
    if (p === '/') return 'Projects';
    if (p === '/ideas') return 'Idea & Script Decompiler';
    if (p === '/characters') return 'Cast (Soul ID)';
    if (p === '/library') return 'Prompt Library';
    if (p === '/chat') return 'AI Copilot';
    if (p === '/settings') return 'Settings';
    if (p.includes('/export')) return 'Export & Checklist';
    if (p.includes('/project/')) return 'Scene Studio';
    return 'Studio';
  })();

  const isInProject = location.pathname.includes('/project/') && activeProject;

  return (
    <header className="app-header">
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
        <button
          type="button"
          className="bf-btn bf-btn-ghost bf-btn-sm mobile-menu-btn"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          style={{ padding: '6px' }}
        >
          <Menu size={18} />
        </button>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            minWidth: 0,
            overflow: 'hidden',
          }}
        >
          {isInProject ? (
            <>
              <button
                type="button"
                onClick={() => navigate('/')}
                className="hide-on-mobile"
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--text-muted)',
                  cursor: 'pointer',
                  fontSize: '13px',
                  padding: '2px 4px',
                  borderRadius: '4px',
                  flexShrink: 0,
                }}
              >
                Projects
              </button>
              <ChevronRight size={14} className="hide-on-mobile" style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
              <span
                style={{
                  fontSize: '13.5px',
                  fontWeight: 600,
                  color: 'var(--text-primary)',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {activeProject.name}
              </span>
              <span className="bf-pill bf-pill-amber hide-on-mobile" style={{ flexShrink: 0 }}>
                {activeProject.aspectRatio || '9:16'}
              </span>
            </>
          ) : (
            <h1
              className="font-display"
              style={{
                margin: 0,
                fontSize: '15.5px',
                fontWeight: 600,
                color: 'var(--text-primary)',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {routeLabel}
            </h1>
          )}
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
        <Button
          variant="ghost"
          size="sm"
          icon={<Search size={14} />}
          onClick={openCommandPalette}
          className="hide-on-mobile"
          style={{ border: '1px solid var(--border-subtle)', color: 'var(--text-muted)' }}
          title="Quick jump (Ctrl+K)"
        >
          Ctrl+K
        </Button>

        <Button
          variant="ghost"
          size="sm"
          onClick={toggleTheme}
          aria-label="Toggle color theme"
          title="Switch dark / light theme"
          style={{ padding: '6px 8px' }}
        >
          {settings.ui.theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
        </Button>

        <Button
          variant={copilotOpen ? 'primary' : 'secondary'}
          size="sm"
          icon={<MessageSquareText size={14} />}
          onClick={() => setCopilotOpen(!copilotOpen)}
          title="Toggle AI Copilot drawer"
        >
          <span className="hide-on-mobile">Copilot</span>
        </Button>
      </div>
    </header>
  );
};
