import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useSettingsStore } from '../../store/useSettingsStore';
import { useAIStore } from '../../store/useAIStore';

export const StatusBar: React.FC = () => {
  const navigate = useNavigate();
  const { getActiveProvider, connectionStatus, connectionError } = useSettingsStore();
  const { tokensUsed } = useAIStore();

  const provider = getActiveProvider();
  const modelLabel = provider?.model?.trim() || 'No model';
  const hasKeyOrLocal =
    provider?.id === 'ollama' ||
    provider?.id === '9router' ||
    Boolean(provider?.apiKey?.trim());

  const statusMeta = (() => {
    switch (connectionStatus) {
      case 'ok':
        return { color: 'var(--accent-success)', text: 'Connected' };
      case 'ready':
        return { color: 'var(--accent-primary)', text: 'Key set · Click to test' };
      case 'fail':
        return { color: 'var(--accent-danger)', text: 'Connection error' };
      default:
        return {
          color: 'var(--text-muted)',
          text: hasKeyOrLocal && !provider?.model?.trim() ? 'No model set' : 'No API key',
        };
    }
  })();

  return (
    <footer className="app-statusbar" role="status">
      <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '8px 14px', minWidth: 0 }}>
        <button
          type="button"
          onClick={() => navigate('/settings')}
          title={connectionError || 'Open AI Provider Settings'}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            background: 'transparent',
            border: 'none',
            padding: 0,
            color: 'var(--text-secondary)',
            fontSize: 'inherit',
            cursor: 'pointer',
          }}
        >
          <span
            style={{
              width: '7px',
              height: '7px',
              borderRadius: '9999px',
              backgroundColor: statusMeta.color,
              flexShrink: 0,
            }}
          />
          <span style={{ color: 'var(--text-primary)', fontWeight: 500 }}>
            {modelLabel}
          </span>
          <span style={{ color: 'var(--text-muted)' }}>·</span>
          <span style={{ color: connectionStatus === 'fail' ? 'var(--accent-danger)' : 'var(--text-secondary)' }}>
            {statusMeta.text}
          </span>
        </button>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', fontFamily: 'var(--font-mono)' }}>
        <span>Tokens: {tokensUsed.toLocaleString()}</span>
        <span className="hide-on-mobile" style={{ color: 'var(--text-muted)' }}>
          Local IndexedDB
        </span>
      </div>
    </footer>
  );
};
