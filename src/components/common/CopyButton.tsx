import React, { useState } from 'react';
import { Copy, Check } from 'lucide-react';
import { toast } from 'sonner';

interface CopyButtonProps {
  text: string;
  label?: string;
  size?: 'sm' | 'md';
}

export const CopyButton: React.FC<CopyButtonProps> = ({
  text,
  label,
  size = 'sm',
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!text) {
      toast.error('Nothing to copy.');
      return;
    }
    
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast.success(label ? `${label} copied!` : 'Copied to clipboard!');
      
      setTimeout(() => {
        setCopied(false);
      }, 2000);
    } catch (err) {
      console.error('Failed to copy text: ', err);
      toast.error('Failed to copy to clipboard.');
    }
  };

  const buttonStyle: React.CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 'var(--space-xs)',
    padding: size === 'sm' ? '4px 8px' : '6px 12px',
    borderRadius: 'var(--radius-sm)',
    fontSize: 'var(--text-xs)',
    fontWeight: 500,
    backgroundColor: 'var(--bg-tertiary)',
    border: '1px solid var(--border-subtle)',
    color: copied ? 'var(--accent-success)' : 'var(--text-secondary)',
    transition: 'all var(--duration-fast) var(--ease-default)',
    cursor: 'pointer',
  };

  const handleMouseEnter = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.style.backgroundColor = 'var(--bg-hover)';
    e.currentTarget.style.borderColor = 'var(--border-default)';
    if (!copied) {
      e.currentTarget.style.color = 'var(--text-primary)';
    }
  };

  const handleMouseLeave = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.style.backgroundColor = 'var(--bg-tertiary)';
    e.currentTarget.style.borderColor = 'var(--border-subtle)';
    if (!copied) {
      e.currentTarget.style.color = 'var(--text-secondary)';
    }
  };

  return (
    <button
      onClick={handleCopy}
      style={buttonStyle}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      type="button"
    >
      {copied ? <Check size={14} /> : <Copy size={14} />}
      {size === 'md' && (copied ? 'Copied' : 'Copy')}
    </button>
  );
};
