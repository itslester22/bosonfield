import React from 'react';

interface LoadingSpinnerProps {
  size?: 'sm' | 'md' | 'lg';
  label?: string;
}

export const LoadingSpinner: React.FC<LoadingSpinnerProps> = ({
  size = 'md',
  label,
}) => {
  const sizes = {
    sm: 16,
    md: 28,
    lg: 48,
  };

  const containerStyle: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 'var(--space-sm)',
    padding: 'var(--space-md)',
  };

  const spinnerStyle: React.CSSProperties = {
    width: `${sizes[size]}px`,
    height: `${sizes[size]}px`,
    border: '3px solid rgba(255, 255, 255, 0.08)',
    borderTopColor: 'var(--accent-primary)',
    borderRadius: '50%',
    animation: 'spin 0.8s linear infinite',
  };

  return (
    <div style={containerStyle}>
      <div style={spinnerStyle} />
      {label && (
        <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}>
          {label}
        </span>
      )}
    </div>
  );
};
