import React from 'react';

interface TextAreaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  helperText?: string;
}

export const TextArea: React.FC<TextAreaProps> = ({
  label,
  error,
  helperText,
  style,
  className = '',
  id,
  rows = 3,
  ...props
}) => {
  const containerStyle: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--space-xs)',
    width: '100%',
    marginBottom: 'var(--space-sm)',
  };

  const labelStyle: React.CSSProperties = {
    fontSize: 'var(--text-xs)',
    fontWeight: 500,
    color: error ? 'var(--accent-danger)' : 'var(--text-secondary)',
  };

  const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: 'var(--space-sm) var(--space-md)',
    backgroundColor: 'var(--bg-tertiary)',
    border: `1px solid ${error ? 'var(--accent-danger)' : 'var(--border-default)'}`,
    borderRadius: 'var(--radius-sm)',
    color: 'var(--text-primary)',
    fontSize: 'var(--text-sm)',
    lineHeight: 1.5,
    resize: 'vertical',
    fontFamily: 'inherit',
    transition: 'all var(--duration-fast) var(--ease-default)',
    ...style,
  };

  const helperStyle: React.CSSProperties = {
    fontSize: '11px',
    color: error ? 'var(--accent-danger)' : 'var(--text-muted)',
  };

  const handleFocus = (e: React.FocusEvent<HTMLTextAreaElement>) => {
    if (!error) {
      e.target.style.borderColor = 'var(--accent-primary)';
      e.target.style.boxShadow = '0 0 0 2px var(--accent-glow)';
    }
  };

  const handleBlur = (e: React.FocusEvent<HTMLTextAreaElement>) => {
    if (!error) {
      e.target.style.borderColor = 'var(--border-default)';
      e.target.style.boxShadow = 'none';
    }
  };

  const inputId = id || `textarea_${Math.random().toString(36).substring(2, 7)}`;

  return (
    <div style={containerStyle} className={className}>
      {label && <label htmlFor={inputId} style={labelStyle}>{label}</label>}
      <textarea
        id={inputId}
        rows={rows}
        style={inputStyle}
        onFocus={handleFocus}
        onBlur={handleBlur}
        {...props}
      />
      {(error || helperText) && (
        <span style={helperStyle}>{error || helperText}</span>
      )}
    </div>
  );
};
