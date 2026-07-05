import React from 'react';
import { X } from 'lucide-react';

interface ChipProps {
  label: string;
  selected?: boolean;
  onClick?: () => void;
  onDelete?: (e: React.MouseEvent) => void;
}

export const Chip: React.FC<ChipProps> = ({
  label,
  selected = false,
  onClick,
  onDelete,
}) => {
  const chipStyle: React.CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 'var(--space-xs)',
    padding: '6px 12px',
    borderRadius: 'var(--radius-full)',
    fontSize: 'var(--text-xs)',
    fontWeight: 500,
    cursor: onClick ? 'pointer' : 'default',
    transition: 'all var(--duration-fast) var(--ease-default)',
    backgroundColor: selected ? 'var(--accent-primary)' : 'var(--bg-tertiary)',
    color: selected ? '#ffffff' : 'var(--text-secondary)',
    border: `1px solid ${selected ? 'var(--accent-primary)' : 'var(--border-subtle)'}`,
  };

  const handleMouseEnter = (e: React.MouseEvent<HTMLSpanElement>) => {
    if (!onClick) return;
    if (!selected) {
      e.currentTarget.style.backgroundColor = 'var(--bg-hover)';
      e.currentTarget.style.color = 'var(--text-primary)';
      e.currentTarget.style.borderColor = 'var(--border-hover)';
    } else {
      e.currentTarget.style.filter = 'brightness(1.1)';
    }
  };

  const handleMouseLeave = (e: React.MouseEvent<HTMLSpanElement>) => {
    e.currentTarget.style.filter = 'none';
    if (!selected) {
      e.currentTarget.style.backgroundColor = 'var(--bg-tertiary)';
      e.currentTarget.style.color = 'var(--text-secondary)';
      e.currentTarget.style.borderColor = 'var(--border-subtle)';
    }
  };

  return (
    <span
      style={chipStyle}
      onClick={onClick}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      {label}
      {onDelete && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            onDelete(e);
          }}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '2px',
            borderRadius: '50%',
            color: selected ? '#ffffff' : 'var(--text-muted)',
            transition: 'background var(--duration-fast)',
          }}
          onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.15)'}
          onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
        >
          <X size={10} />
        </button>
      )}
    </span>
  );
};
