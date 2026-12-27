import React from 'react';
import { Copy, ExternalLink } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from './Button';

export interface ExternalTarget {
  label: string;
  url: string;
}

const IMAGE_TARGETS: ExternalTarget[] = [
  { label: 'Gemini', url: 'https://gemini.google.com/app' },
  { label: 'ChatGPT', url: 'https://chatgpt.com' },
];

const VIDEO_TARGETS: ExternalTarget[] = [
  { label: 'Google Flow', url: 'https://labs.google/fx/tools/flow' },
  { label: 'Kling', url: 'https://app.klingai.com' },
  { label: 'Gemini', url: 'https://gemini.google.com/app' },
];

interface ExternalLaunchBarProps {
  promptText: string;
  mode: 'image' | 'video';
  compact?: boolean;
}

export const ExternalLaunchBar: React.FC<ExternalLaunchBarProps> = ({
  promptText,
  mode,
  compact = false,
}) => {
  const targets = mode === 'image' ? IMAGE_TARGETS : VIDEO_TARGETS;

  const copyOnly = async () => {
    if (!promptText.trim()) {
      toast.error('Generate or write a prompt first.');
      return;
    }
    try {
      await navigator.clipboard.writeText(promptText);
      toast.success('Prompt copied to clipboard.');
    } catch {
      toast.error('Could not copy to clipboard.');
    }
  };

  const copyAndOpen = async (target: ExternalTarget) => {
    if (!promptText.trim()) {
      toast.error('Generate or write a prompt first.');
      return;
    }
    try {
      await navigator.clipboard.writeText(promptText);
      toast.success(`Copied prompt — opening ${target.label}. Paste with Ctrl+V.`);
    } catch {
      toast.message(`Opening ${target.label} (copy manually if blocked).`);
    }
    window.open(target.url, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="launch-bar">
      <Button
        variant="secondary"
        size="sm"
        icon={<Copy size={13} />}
        onClick={copyOnly}
        disabled={!promptText.trim()}
      >
        {compact ? 'Copy' : 'Copy Prompt'}
      </Button>
      {targets.map((target) => (
        <Button
          key={target.label}
          variant="ghost"
          size="sm"
          icon={<ExternalLink size={12} />}
          onClick={() => copyAndOpen(target)}
          disabled={!promptText.trim()}
          title={`Copy prompt and open ${target.label} in a new tab`}
          style={{ border: '1px solid var(--border-default)' }}
        >
          {compact ? target.label : `Copy & Open ${target.label}`}
        </Button>
      ))}
    </div>
  );
};
