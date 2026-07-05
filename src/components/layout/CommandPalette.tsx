import React, { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useUIStore } from '../../store/useUIStore';
import { useProjectStore } from '../../store/useProjectStore';
import { Search, Folder, UserPlus, PlusCircle, Settings, Library, Sparkles } from 'lucide-react';

export const CommandPalette: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  
  const { setActiveProjectId, setActivePage } = useUIStore();
  const { projects, setActiveProject } = useProjectStore();
  
  const navigate = useNavigate();
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        setIsOpen((prev) => !prev);
        setQuery('');
        setSelectedIndex(0);
      } else if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  // Build standard actions
  const actions = [
    { id: 'new_project', label: 'Create New Project', icon: <PlusCircle size={16} />, action: () => { setActivePage('dashboard'); navigate('/'); } },
    { id: 'new_char', label: 'Create New Character (Soul ID)', icon: <UserPlus size={16} />, action: () => { setActivePage('characters'); navigate('/characters'); } },
    { id: 'gen_ideas', label: 'Open Idea Generator', icon: <Sparkles size={16} />, action: () => { setActivePage('ideas'); navigate('/ideas'); } },
    { id: 'library', label: 'View Prompt Library', icon: <Library size={16} />, action: () => { setActivePage('library'); navigate('/library'); } },
    { id: 'settings', label: 'Open System Settings', icon: <Settings size={16} />, action: () => { setActivePage('settings'); navigate('/settings'); } },
  ];

  // Add active project options
  const projectActions = projects.map((p) => ({
    id: `project_${p.id}`,
    label: `Switch to Project: ${p.name}`,
    icon: <Folder size={16} />,
    action: () => {
      setActiveProjectId(p.id);
      setActiveProject(p);
      setActivePage('storyboard');
      navigate(`/project/${p.id}/storyboard`);
    },
  }));

  const allItems = [...actions, ...projectActions];

  // Filter based on search query
  const filteredItems = allItems.filter((item) =>
    item.label.toLowerCase().includes(query.toLowerCase())
  );

  const handleSelectItem = (index: number) => {
    const item = filteredItems[index];
    if (item) {
      item.action();
      setIsOpen(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % filteredItems.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + filteredItems.length) % filteredItems.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      handleSelectItem(selectedIndex);
    }
  };

  const backdropStyle: React.CSSProperties = {
    position: 'fixed',
    top: 0,
    left: 0,
    width: '100vw',
    height: '100vh',
    backgroundColor: 'rgba(5, 5, 8, 0.75)',
    backdropFilter: 'blur(8px)',
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'center',
    zIndex: 9999,
    paddingTop: '15vh',
  };

  const paletteStyle: React.CSSProperties = {
    backgroundColor: 'var(--bg-secondary)',
    border: '1px solid var(--border-default)',
    borderRadius: 'var(--radius-lg)',
    boxShadow: 'var(--shadow-lg)',
    width: '100%',
    maxWidth: '550px',
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column',
  };

  const searchBoxStyle: React.CSSProperties = {
    padding: 'var(--space-md)',
    borderBottom: '1px solid var(--border-subtle)',
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--space-sm)',
  };

  const inputStyle: React.CSSProperties = {
    width: '100%',
    fontSize: 'var(--text-base)',
    color: 'var(--text-primary)',
    outline: 'none',
  };

  const listStyle: React.CSSProperties = {
    maxHeight: '300px',
    overflowY: 'auto',
    padding: 'var(--space-sm)',
  };

  const itemStyle = (isActive: boolean): React.CSSProperties => ({
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--space-md)',
    padding: '10px 14px',
    borderRadius: 'var(--radius-sm)',
    fontSize: 'var(--text-sm)',
    color: isActive ? 'var(--text-primary)' : 'var(--text-secondary)',
    backgroundColor: isActive ? 'var(--bg-active)' : 'transparent',
    cursor: 'pointer',
    transition: 'all var(--duration-fast) var(--ease-default)',
  });

  return (
    <div style={backdropStyle} onClick={() => setIsOpen(false)}>
      <div style={paletteStyle} onClick={(e) => e.stopPropagation()} onKeyDown={handleKeyDown}>
        <div style={searchBoxStyle}>
          <Search size={18} style={{ color: 'var(--text-muted)' }} />
          <input
            ref={inputRef}
            type="text"
            placeholder="Type a command or search projects... (Ctrl+K)"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            style={inputStyle}
          />
        </div>
        
        <div style={listStyle} ref={listRef}>
          {filteredItems.length === 0 ? (
            <div style={{ padding: 'var(--space-md)', textAlign: 'center', color: 'var(--text-muted)', fontSize: 'var(--text-sm)' }}>
              No results found for "{query}"
            </div>
          ) : (
            filteredItems.map((item, idx) => (
              <div
                key={item.id}
                style={itemStyle(idx === selectedIndex)}
                onClick={() => handleSelectItem(idx)}
                onMouseEnter={() => setSelectedIndex(idx)}
              >
                <span style={{ color: idx === selectedIndex ? 'var(--accent-primary)' : 'var(--text-muted)' }}>
                  {item.icon}
                </span>
                <span>{item.label}</span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
