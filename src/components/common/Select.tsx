import React from 'react';

interface SelectOption {
  value: string;
  label: string;
}

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  options: SelectOption[];
  error?: string;
  helperText?: string;
}

export const Select: React.FC<SelectProps> = ({
  label,
  options,
  error,
  helperText,
  style,
  className = '',
  id,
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

  const selectWrapperStyle: React.CSSProperties = {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    width: '100%',
  };

  const selectStyle: React.CSSProperties = {
    width: '100%',
    padding: 'var(--space-sm) var(--space-md)',
    paddingRight: '40px', // space for custom arrow
    backgroundColor: 'var(--bg-tertiary)',
    border: `1px solid ${error ? 'var(--accent-danger)' : 'var(--border-default)'}`,
    borderRadius: 'var(--radius-sm)',
    color: 'var(--text-primary)',
    fontSize: 'var(--text-sm)',
    appearance: 'none', // Remove native arrow
    backgroundImage: `url("data:image/svg+xml;charset=UTF-8,%3csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%239898b0' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3e%3cpolyline points='6 9 12 15 18 9'%3e%3c/polyline%3e%3c/svg%3e")`,
    backgroundRepeat: 'no-repeat',
    backgroundPosition: 'right 12px center',
    backgroundSize: '16px',
    cursor: 'pointer',
    transition: 'all var(--duration-fast) var(--ease-default)',
    ...style,
  };

  const helperStyle: React.CSSProperties = {
    fontSize: '11px',
    color: error ? 'var(--accent-danger)' : 'var(--text-muted)',
  };

  const handleFocus = (e: React.FocusEvent<HTMLSelectElement>) => {
    if (!error) {
      e.target.style.borderColor = 'var(--accent-primary)';
      e.target.style.boxShadow = '0 0 0 2px var(--accent-glow)';
    }
  };

  const handleBlur = (e: React.FocusEvent<HTMLSelectElement>) => {
    if (!error) {
      e.target.style.borderColor = 'var(--border-default)';
      e.target.style.boxShadow = 'none';
    }
  };

  const selectId = id || `select_${Math.random().toString(36).substring(2, 7)}`;

  return (
    <div style={containerStyle} className={className}>
      {label && <label htmlFor={selectId} style={labelStyle}>{label}</label>}
      <div style={selectWrapperStyle}>
        <select
          id={selectId}
          style={selectStyle}
          onFocus={handleFocus}
          onBlur={handleBlur}
          {...props}
        >
          {options.map((opt) => (
            <option key={opt.value} value={opt.value} style={{ backgroundColor: 'var(--bg-secondary)', color: 'var(--text-primary)' }}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>
      {(error || helperText) && (
        <span style={helperStyle}>{error || helperText}</span>
      )}
    </div>
  );
};
