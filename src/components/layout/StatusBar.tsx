import React, { useEffect, useState } from 'react';
import { useSettingsStore } from '../../store/useSettingsStore';
import { useAIStore } from '../../store/useAIStore';
import { CheckCircle2, AlertCircle, Wifi, Activity } from 'lucide-react';

export const StatusBar: React.FC = () => {
  const { getActiveProvider, testConnection, settings } = useSettingsStore();
  const { tokensUsed } = useAIStore();
  const [connStatus, setConnStatus] = useState<'idle' | 'ok' | 'fail'>('idle');
  const [apiError, setApiError] = useState<string | null>(null);

  const provider = getActiveProvider();

  useEffect(() => {
    const checkApi = async () => {
      if (!provider.apiKey && provider.id !== 'ollama') {
        setConnStatus('fail');
        setApiError('API Key missing');
        return;
      }
      
      const res = await testConnection();
      if (res.success) {
        setConnStatus('ok');
        setApiError(null);
      } else {
        setConnStatus('fail');
        setApiError(res.error || 'Connection failed');
      }
    };

    checkApi();
    
    // Check connection health every 30 seconds
    const interval = setInterval(checkApi, 30000);
    return () => clearInterval(interval);
  }, [provider.id, provider.apiKey, provider.baseUrl, provider.model, testConnection]);

  const barStyle: React.CSSProperties = {
    height: '24px',
    width: '100%',
    backgroundColor: 'var(--bg-secondary)',
    borderTop: '1px solid var(--border-subtle)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '0 var(--space-md)',
    fontSize: '11px',
    color: 'var(--text-secondary)',
    zIndex: 10,
    flexShrink: 0,
  };

  const sectionStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--space-sm)',
  };

  const getStatusIndicator = () => {
    if (connStatus === 'ok') {
      return (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: 'var(--accent-success)' }}>
          <CheckCircle2 size={12} /> Connected
        </span>
      );
    } else if (connStatus === 'fail') {
      return (
        <span
          style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: 'var(--accent-danger)' }}
          title={apiError || 'API error details'}
        >
          <AlertCircle size={12} /> Disconnected {apiError ? `(${apiError})` : ''}
        </span>
      );
    }
    return (
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: 'var(--text-muted)' }}>
        <Wifi size={12} /> Checking...
      </span>
    );
  };

  return (
    <div style={barStyle}>
      <div style={sectionStyle}>
        <Activity size={12} />
        <span>Active Model: <strong>{provider.name} ({provider.model})</strong></span>
      </div>

      <div style={sectionStyle}>
        {getStatusIndicator()}
        <span style={{ color: 'var(--border-hover)' }}>|</span>
        <span>Session Tokens: <strong>{tokensUsed}</strong></span>
      </div>
    </div>
  );
};
