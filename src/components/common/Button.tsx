import React from 'react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost' | 'success';
  size?: 'sm' | 'md' | 'lg';
  fullWidth?: boolean;
  icon?: React.ReactNode;
}

export const Button: React.FC<ButtonProps> = ({
  children,
  variant = 'secondary',
  size = 'md',
  fullWidth = false,
  icon,
  className = '',
  disabled,
  ...props
}) => {
  const baseStyles = 'inline-flex items-center justify-center font-medium rounded transition-all duration-150 focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed';
  
  const variants = {
    primary: 'background-color: var(--accent-primary) color: white border: 1px solid var(--accent-primary) hover:filter hover:brightness-110 active:brightness-95',
    secondary: 'background-color: var(--bg-tertiary) color: var(--text-primary) border: 1px solid var(--border-default) hover:bg-hover active:bg-active',
    success: 'background-color: var(--accent-success) color: var(--bg-primary) border: 1px solid var(--accent-success) hover:brightness-110 active:brightness-95',
    danger: 'background-color: transparent color: var(--accent-danger) border: 1px solid var(--accent-danger) hover:bg-red-900/10 active:bg-red-900/20',
    ghost: 'background-color: transparent color: var(--text-secondary) hover:bg-hover hover:color-text-primary active:bg-active',
  };

  const inlineStyles: Record<string, React.CSSProperties> = {
    primary: {
      backgroundColor: 'var(--accent-primary)',
      color: '#ffffff',
      border: '1px solid var(--accent-primary)',
    },
    secondary: {
      backgroundColor: 'var(--bg-tertiary)',
      color: 'var(--text-primary)',
      border: '1px solid var(--border-default)',
    },
    success: {
      backgroundColor: 'var(--accent-success)',
      color: 'var(--bg-primary)',
      border: '1px solid var(--accent-success)',
    },
    danger: {
      backgroundColor: 'rgba(252, 92, 108, 0.08)',
      color: 'var(--accent-danger)',
      border: '1px solid var(--accent-danger)',
    },
    ghost: {
      backgroundColor: 'transparent',
      color: 'var(--text-secondary)',
    }
  };

  const sizes = {
    sm: { padding: 'var(--space-xs) var(--space-sm)', fontSize: 'var(--text-xs)', gap: 'var(--space-xs)' },
    md: { padding: 'var(--space-sm) var(--space-md)', fontSize: 'var(--text-sm)', gap: 'var(--space-sm)' },
    lg: { padding: 'var(--space-md) var(--space-lg)', fontSize: 'var(--text-base)', gap: 'var(--space-md)' },
  };

  const style = {
    ...inlineStyles[variant],
    ...sizes[size],
    width: fullWidth ? '100%' : 'auto',
    borderRadius: 'var(--radius-sm)',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: disabled ? 'not-allowed' : 'pointer',
    opacity: disabled ? 0.5 : 1,
    transition: 'all var(--duration-fast) var(--ease-default)',
  };

  const handleMouseEnter = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (variant === 'primary' || variant === 'success') {
      e.currentTarget.style.filter = 'brightness(1.1)';
      e.currentTarget.style.boxShadow = 'var(--shadow-glow)';
    } else if (variant === 'secondary') {
      e.currentTarget.style.backgroundColor = 'var(--bg-hover)';
      e.currentTarget.style.borderColor = 'var(--border-hover)';
    } else if (variant === 'danger') {
      e.currentTarget.style.backgroundColor = 'rgba(252, 92, 108, 0.15)';
    } else if (variant === 'ghost') {
      e.currentTarget.style.backgroundColor = 'var(--bg-hover)';
      e.currentTarget.style.color = 'var(--text-primary)';
    }
  };

  const handleMouseLeave = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.style.filter = 'none';
    e.currentTarget.style.boxShadow = 'none';
    if (variant === 'secondary') {
      e.currentTarget.style.backgroundColor = 'var(--bg-tertiary)';
      e.currentTarget.style.borderColor = 'var(--border-default)';
    } else if (variant === 'danger') {
      e.currentTarget.style.backgroundColor = 'rgba(252, 92, 108, 0.08)';
    } else if (variant === 'ghost') {
      e.currentTarget.style.backgroundColor = 'transparent';
      e.currentTarget.style.color = 'var(--text-secondary)';
    }
  };

  return (
    <button
      className={`${className}`}
      style={style}
      disabled={disabled}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      {...props}
    >
      {icon && <span style={{ display: 'inline-flex', alignItems: 'center' }}>{icon}</span>}
      {children}
    </button>
  );
};
