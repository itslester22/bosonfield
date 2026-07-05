import React from 'react';

interface BadgeProps {
  children: React.ReactNode;
  variant?: 'primary' | 'secondary' | 'success' | 'warning' | 'danger' | 'info';
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'secondary',
}) => {
  const styles: Record<string, React.CSSProperties> = {
    primary: {
      backgroundColor: 'rgba(124, 92, 252, 0.12)',
      color: 'var(--accent-primary)',
      border: '1px solid rgba(124, 92, 252, 0.25)',
    },
    secondary: {
      backgroundColor: 'var(--bg-active)',
      color: 'var(--text-secondary)',
      border: '1px solid var(--border-default)',
    },
    success: {
      backgroundColor: 'rgba(76, 220, 140, 0.12)',
      color: 'var(--accent-success)',
      border: '1px solid rgba(76, 220, 140, 0.25)',
    },
    warning: {
      backgroundColor: 'rgba(252, 184, 92, 0.12)',
      color: 'var(--accent-warning)',
      border: '1px solid rgba(252, 184, 92, 0.25)',
    },
    danger: {
      backgroundColor: 'rgba(252, 92, 108, 0.12)',
      color: 'var(--accent-danger)',
      border: '1px solid rgba(252, 92, 108, 0.25)',
    },
    info: {
      backgroundColor: 'rgba(92, 140, 252, 0.12)',
      color: 'var(--accent-secondary)',
      border: '1px solid rgba(92, 140, 252, 0.25)',
    },
  };

  const badgeStyle: React.CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    padding: '2px 8px',
    fontSize: '11px',
    fontWeight: 500,
    borderRadius: 'var(--radius-full)',
    ...styles[variant],
  };

  return <span style={badgeStyle}>{children}</span>;
};
