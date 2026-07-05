import React from 'react';

interface ToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
}

export const Toggle: React.FC<ToggleProps> = ({
  checked,
  onChange,
  label,
}) => {
  const containerStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--space-sm)',
    cursor: 'pointer',
  };

  const switchStyle: React.CSSProperties = {
    width: '40px',
    height: '20px',
    borderRadius: 'var(--radius-full)',
    backgroundColor: checked ? 'var(--accent-primary)' : 'var(--bg-active)',
    border: '1px solid var(--border-default)',
    position: 'relative',
    transition: 'background-color var(--duration-normal) var(--ease-default)',
  };

  const handleStyle: React.CSSProperties = {
    width: '14px',
    height: '14px',
    borderRadius: '50%',
    backgroundColor: '#ffffff',
    position: 'absolute',
    top: '2px',
    left: checked ? '22px' : '2px',
    transition: 'left var(--duration-normal) var(--ease-default)',
    boxShadow: 'var(--shadow-sm)',
  };

  return (
    <div style={containerStyle} onClick={() => onChange(!checked)}>
      <div style={switchStyle}>
        <div style={handleStyle} />
      </div>
      {label && (
        <span style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)' }}>
          {label}
        </span>
      )}
    </div>
  );
};
