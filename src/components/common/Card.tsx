import React from 'react';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  active?: boolean;
  hoverable?: boolean;
}

export const Card: React.FC<CardProps> = ({
  children,
  active = false,
  hoverable = true,
  style,
  className = '',
  ...props
}) => {
  const cardStyle: React.CSSProperties = {
    backgroundColor: 'var(--bg-card)',
    border: `1px solid ${active ? 'var(--accent-primary)' : 'var(--border-subtle)'}`,
    borderRadius: 'var(--radius-md)',
    padding: 'var(--space-md)',
    boxShadow: active ? 'var(--shadow-glow)' : 'var(--shadow-sm)',
    transition: 'all var(--duration-normal) var(--ease-default)',
    cursor: hoverable ? 'pointer' : 'default',
    ...style,
  };

  const handleMouseEnter = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!hoverable) return;
    e.currentTarget.style.borderColor = active ? 'var(--accent-primary)' : 'var(--border-hover)';
    if (!active) {
      e.currentTarget.style.boxShadow = 'var(--shadow-md)';
    }
  };

  const handleMouseLeave = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!hoverable) return;
    e.currentTarget.style.borderColor = active ? 'var(--accent-primary)' : 'var(--border-subtle)';
    if (!active) {
      e.currentTarget.style.boxShadow = 'var(--shadow-sm)';
    }
  };

  return (
    <div
      style={cardStyle}
      className={`glass-card ${className}`}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      {...props}
    >
      {children}
    </div>
  );
};
