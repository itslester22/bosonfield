import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Folder,
  Library,
  MessageSquareText,
  PlusCircle,
  Search,
  Settings,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import { useUIStore } from '../../store/useUIStore';
import { useProjectStore } from '../../store/useProjectStore';

export const CommandPalette: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);

  const { setActiveProjectId } = useUIStore();
  const { projects, setActiveProject } = useProjectStore();
  const navigate = useNavigate();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const pointerDownOnBackdrop = useRef(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsOpen((prev) => !prev);
        setQuery('');
        setSelectedIndex(0);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen) {
      if (!dialog.open) dialog.showModal();
      setTimeout(() => inputRef.current?.focus(), 20);
    } else if (dialog.open) {
      dialog.returnValue = '';
      dialog.close();
    }
  }, [isOpen]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const onCancel = (e: Event) => {
      e.preventDefault();
      setIsOpen(false);
    };
    const onClose = () => setIsOpen(false);
    dialog.addEventListener('cancel', onCancel);
    dialog.addEventListener('close', onClose);
    return () => {
      dialog.removeEventListener('cancel', onCancel);
      dialog.removeEventListener('close', onClose);
    };
  }, []);

  const actions = [
    {
      id: 'new_project',
      label: 'Projects Dashboard',
      icon: <PlusCircle size={15} />,
      action: () => navigate('/'),
    },
    {
      id: 'gen_ideas',
      label: 'Idea & Script Decompiler',
      icon: <Sparkles size={15} />,
      action: () => navigate('/ideas'),
    },
    {
      id: 'new_char',
      label: 'Cast & Characters (Soul ID)',
      icon: <UserPlus size={15} />,
      action: () => navigate('/characters'),
    },
    {
      id: 'library',
      label: 'Prompt Library',
      icon: <Library size={15} />,
      action: () => navigate('/library'),
    },
    {
      id: 'copilot',
      label: 'Full-Page AI Copilot',
      icon: <MessageSquareText size={15} />,
      action: () => navigate('/chat'),
    },
    {
      id: 'settings',
      label: 'API & App Settings',
      icon: <Settings size={15} />,
      action: () => navigate('/settings'),
    },
  ];

  const projectActions = projects.map((p) => ({
    id: `project_${p.id}`,
    label: `Open Project: ${p.name}`,
    icon: <Folder size={15} />,
    action: () => {
      setActiveProjectId(p.id);
      setActiveProject(p);
      navigate(`/project/${p.id}/studio`);
    },
  }));

  const filteredItems = [...actions, ...projectActions].filter((item) =>
    item.label.toLowerCase().includes(query.toLowerCase())
  );

  const selectItem = (idx: number) => {
    const item = filteredItems[idx];
    if (item) {
      item.action();
      setIsOpen(false);
    }
  };

  const dialogAttrs: Record<string, any> = { closedby: 'any' };

  return (
    <dialog
      ref={dialogRef}
      className="bf-dialog"
      data-size="md"
      aria-label="Command palette"
      onPointerDown={(e) => {
        pointerDownOnBackdrop.current = e.target === dialogRef.current;
      }}
      onPointerUp={(e) => {
        if (pointerDownOnBackdrop.current && e.target === dialogRef.current) {
          setIsOpen(false);
        }
        pointerDownOnBackdrop.current = false;
      }}
      style={{ marginTop: '12vh' }}
      {...dialogAttrs}
    >
      {isOpen && (
        <div
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setSelectedIndex((prev) =>
                filteredItems.length ? (prev + 1) % filteredItems.length : 0
              );
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setSelectedIndex((prev) =>
                filteredItems.length
                  ? (prev - 1 + filteredItems.length) % filteredItems.length
                  : 0
              );
            } else if (e.key === 'Enter') {
              e.preventDefault();
              selectItem(selectedIndex);
            }
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              padding: '13px 16px',
              borderBottom: '1px solid var(--border-subtle)',
            }}
          >
            <Search size={17} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
            <input
              ref={inputRef}
              type="text"
              placeholder="Jump to project or tool..."
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setSelectedIndex(0);
              }}
              style={{
                width: '100%',
                background: 'transparent',
                border: 'none',
                color: 'var(--text-primary)',
                fontSize: '14.5px',
                outline: 'none',
              }}
            />
          </div>

          <div style={{ maxHeight: '320px', overflowY: 'auto', padding: '8px' }}>
            {filteredItems.length === 0 ? (
              <div
                style={{
                  padding: '20px',
                  textAlign: 'center',
                  color: 'var(--text-muted)',
                  fontSize: '13px',
                }}
              >
                No matches for "{query}"
              </div>
            ) : (
              filteredItems.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectItem(idx)}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '11px',
                    padding: '9px 12px',
                    borderRadius: '6px',
                    border: 'none',
                    cursor: 'pointer',
                    textAlign: 'left',
                    fontSize: '13.5px',
                    backgroundColor:
                      idx === selectedIndex ? 'var(--bg-active)' : 'transparent',
                    color:
                      idx === selectedIndex
                        ? 'var(--text-primary)'
                        : 'var(--text-secondary)',
                  }}
                >
                  <span
                    style={{
                      color:
                        idx === selectedIndex
                          ? 'var(--accent-primary)'
                          : 'var(--text-muted)',
                      display: 'inline-flex',
                    }}
                  >
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </dialog>
  );
};
