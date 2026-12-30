import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Plus,
  RefreshCw,
  ShieldAlert,
  Trash2,
  Upload,
  Wifi,
} from 'lucide-react';
import { toast } from 'sonner';
import { useSettingsStore } from '../store/useSettingsStore';
import { usePresetStore } from '../store/usePresetStore';
import { useUIStore } from '../store/useUIStore';
import { db } from '../db/database';
import { Button } from '../components/common/Button';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { LoadingSpinner } from '../components/common/LoadingSpinner';

export const SettingsPage: React.FC = () => {
  const { settings, isLoading, loadSettings, updateSettings, testConnection, getActiveProvider } =
    useSettingsStore();
  const {
    customCategories,
    customModifiers,
    loadCustomPresets,
    addCustomCategory,
    deleteCustomCategory,
    addCustomModifier,
    deleteCustomModifier,
    resetToDefaults,
  } = usePresetStore();
  const { setActivePage } = useUIStore();

  const [activeTab, setActiveTab] = useState<'api' | 'presets' | 'data'>('api');
  const [testingConn, setTestingConn] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; model: string; error?: string } | null>(null);
  const [showKey, setShowKey] = useState(false);

  const [providerName, setProviderName] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [baseUrl, setBaseUrl] = useState('');
  const [model, setModel] = useState('');
  const [temperature, setTemperature] = useState(0.7);
  const [maxTokens, setMaxTokens] = useState(8192);

  const [catLabel, setCatLabel] = useState('');
  const [catIcon, setCatIcon] = useState('🎬');
  const [catColor, setCatColor] = useState('#e89b3c');
  const [newModifier, setNewModifier] = useState('');

  const [confirmAction, setConfirmAction] = useState<
    | { type: 'reset_presets' }
    | { type: 'clear_db' }
    | { type: 'import_backup'; data: any }
    | null
  >(null);

  useEffect(() => {
    loadSettings();
    loadCustomPresets();
    setActivePage('settings');
  }, [loadSettings, loadCustomPresets, setActivePage]);

  const provider = getActiveProvider();

  useEffect(() => {
    if (provider) {
      setProviderName(provider.name);
      setApiKey(provider.apiKey);
      setBaseUrl(provider.baseUrl);
      setModel(provider.model);
      setTemperature(provider.temperature);
      setMaxTokens(provider.maxTokens);
      setTestResult(null);
    }
  }, [provider, settings.api.activeProviderId]);

  if (isLoading) {
    return <LoadingSpinner label="Loading settings…" />;
  }

  const saveProvider = async () => {
    await updateSettings((prev) => ({
      ...prev,
      api: {
        ...prev.api,
        providers: prev.api.providers.map((p) =>
          p.id === prev.api.activeProviderId
            ? { ...p, name: providerName, apiKey: apiKey.trim(), baseUrl: baseUrl.trim(), model: model.trim(), temperature, maxTokens }
            : p
        ),
      },
    }));
    toast.success('API settings saved.');
  };

  const handleTest = async () => {
    await saveProvider();
    setTestingConn(true);
    setTestResult(null);
    try {
      const res = await testConnection();
      setTestResult(res);
      if (res.success) toast.success(`Connected to ${res.model}`);
      else toast.error(res.error || 'Connection failed.');
    } finally {
      setTestingConn(false);
    }
  };

  const handleExportBackup = async () => {
    const backup = {
      version: 1,
      appName: 'Bosonfield',
      exportedAt: new Date().toISOString(),
      projects: await db.projects.toArray(),
      characters: await db.characters.toArray(),
      chatMessages: await db.chatMessages.toArray(),
      settings: await db.settings.toArray(),
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bosonfield_backup_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success('Full database backup downloaded.');
  };

  const handleSelectBackupFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!parsed.version || !parsed.projects || !parsed.characters) {
          toast.error('Invalid backup file.');
          return;
        }
        setConfirmAction({ type: 'import_backup', data: parsed });
      } catch {
        toast.error('Could not parse JSON file.');
      }
    };
    reader.readAsText(file);
  };

  const executeConfirmedAction = async () => {
    if (!confirmAction) return;
    const action = confirmAction;
    setConfirmAction(null);

    if (action.type === 'reset_presets') {
      await resetToDefaults();
      toast.success('Custom presets reset.');
      window.location.reload();
    } else if (action.type === 'clear_db') {
      await db.projects.clear();
      await db.characters.clear();
      await db.chatMessages.clear();
      await db.settings.clear();
      toast.success('Local database cleared. Reloading…');
      setTimeout(() => window.location.reload(), 600);
    } else if (action.type === 'import_backup') {
      const backup = action.data;
      await db.projects.clear();
      await db.characters.clear();
      await db.chatMessages.clear();
      await db.settings.clear();
      for (const s of backup.settings || []) await db.settings.put(s);
      for (const c of backup.characters || []) {
        await db.characters.put({ ...c, createdAt: new Date(c.createdAt), updatedAt: new Date(c.updatedAt) });
      }
      for (const p of backup.projects || []) {
        await db.projects.put({ ...p, createdAt: new Date(p.createdAt), updatedAt: new Date(p.updatedAt) });
      }
      for (const m of backup.chatMessages || []) {
        await db.chatMessages.put({ ...m, timestamp: new Date(m.timestamp) });
      }
      toast.success('Backup restored! Reloading…');
      setTimeout(() => window.location.reload(), 600);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      <div>
        <h2 className="font-display" style={{ margin: '0 0 4px', fontSize: '1.4rem' }}>
          Settings & Backups
        </h2>
        <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-secondary)' }}>
          Bring your own AI API key (saved strictly inside your browser's local IndexedDB).
        </p>
      </div>

      <div style={{ display: 'flex', gap: '6px', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '8px', flexWrap: 'wrap' }}>
        {(
          [
            { id: 'api', label: 'API Provider' },
            { id: 'presets', label: 'Custom Presets' },
            { id: 'data', label: 'Data & Backups' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={`bf-btn bf-btn-sm ${activeTab === tab.id ? 'bf-btn-primary' : 'bf-btn-ghost'}`}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'api' && (
        <div className="studio-split-grid">
          <div className="bf-panel" style={{ display: 'flex', flexDirection: 'column', gap: '13px' }}>
            <div>
              <label className="bf-label" htmlFor="set-prov">Active Provider</label>
              <select
                id="set-prov"
                className="bf-select"
                value={settings.api.activeProviderId}
                onChange={(e) =>
                  updateSettings((prev) => ({
                    ...prev,
                    api: { ...prev.api, activeProviderId: e.target.value },
                  }))
                }
              >
                {settings.api.providers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="bf-label" htmlFor="set-key">API Key</label>
              <div style={{ display: 'flex', gap: '6px' }}>
                <input
                  id="set-key"
                  type={showKey ? 'text' : 'password'}
                  className="bf-input font-mono"
                  placeholder={provider.id === 'ollama' ? 'Not required for Ollama' : 'Paste API key…'}
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                />
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setShowKey((v) => !v)}
                  aria-label={showKey ? 'Hide API key' : 'Show API key'}
                >
                  {showKey ? <EyeOff size={15} /> : <Eye size={15} />}
                </Button>
              </div>
            </div>

            <div className="studio-form-row">
              <div>
                <label className="bf-label" htmlFor="set-model">Model ID</label>
                <input
                  id="set-model"
                  className="bf-input font-mono"
                  placeholder="Enter model ID (e.g. gemini-3.8-flash, gemini-3.5-flash-lite, llama3)"
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                />
              </div>
              <div>
                <label className="bf-label" htmlFor="set-name">Display Label</label>
                <input id="set-name" className="bf-input" value={providerName} onChange={(e) => setProviderName(e.target.value)} />
              </div>
            </div>

            <div>
              <label className="bf-label" htmlFor="set-url">Base URL (OpenAI-compatible)</label>
              <input id="set-url" className="bf-input font-mono" value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} />
            </div>

            <div className="studio-form-row">
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '4px' }}>
                  <span>Temperature</span><strong>{temperature}</strong>
                </div>
                <input
                  type="range"
                  min="0.1"
                  max="1.5"
                  step="0.1"
                  value={temperature}
                  onChange={(e) => setTemperature(Number(e.target.value))}
                  style={{ width: '100%', accentColor: 'var(--accent-primary)' }}
                />
              </div>
              <div>
                <label className="bf-label" htmlFor="set-tok">Max Response Tokens</label>
                <input
                  id="set-tok"
                  type="number"
                  className="bf-input font-mono"
                  value={maxTokens}
                  onChange={(e) => setMaxTokens(Number(e.target.value) || 4096)}
                />
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', borderTop: '1px solid var(--border-subtle)', paddingTop: '12px' }}>
              <Button
                variant="secondary"
                size="sm"
                icon={testingConn ? <RefreshCw size={13} /> : <Wifi size={13} />}
                onClick={handleTest}
                disabled={testingConn}
              >
                {testingConn ? 'Testing…' : 'Save & Test'}
              </Button>
              <Button variant="primary" size="sm" onClick={saveProvider}>
                Save
              </Button>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {testResult && (
              <div
                className="bf-panel"
                style={{
                  borderLeft: `4px solid ${testResult.success ? 'var(--accent-success)' : 'var(--accent-danger)'}`,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontWeight: 600, fontSize: '13.5px' }}>
                  {testResult.success ? (
                    <CheckCircle2 size={16} style={{ color: 'var(--accent-success)' }} />
                  ) : (
                    <AlertCircle size={16} style={{ color: 'var(--accent-danger)' }} />
                  )}
                  {testResult.success ? `Connected · ${testResult.model}` : 'Connection failed'}
                </div>
                {testResult.error && (
                  <div className="font-mono" style={{ fontSize: '11.5px', color: 'var(--text-secondary)', whiteSpace: 'pre-wrap' }}>
                    {testResult.error}
                  </div>
                )}
              </div>
            )}

            <div className="bf-panel-elevated" style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '12.5px', lineHeight: 1.5 }}>
              <strong style={{ fontSize: '13.5px', color: 'var(--accent-primary)' }}>
                Free Gemini Quick-Start (Recommended)
              </strong>
              <ol style={{ margin: 0, paddingLeft: '18px', color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <li>Open Google AI Studio and create a free API key.</li>
                <li>Paste it into the API Key field on the left.</li>
                <li>Keep model set to <code className="font-mono">gemini-3.8-flash</code> (or use <code className="font-mono">gemini-3.5-flash-lite</code> for higher free daily limits) and click <strong>Save & Test</strong>.</li>
              </ol>
              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noopener noreferrer"
                className="bf-btn bf-btn-primary bf-btn-sm"
                style={{ textDecoration: 'none', alignSelf: 'flex-start' }}
              >
                Get Free Gemini API Key <ExternalLink size={12} />
              </a>

              <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: '10px', color: 'var(--text-muted)', fontSize: '12px' }}>
                <strong>Local Ollama / Production CORS note:</strong> When running a deployed static build without Vite's dev proxy, local Ollama requires <code className="font-mono">OLLAMA_ORIGINS="*"</code> so your browser is allowed to connect.
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'presets' && (
        <div className="studio-equal-grid">
          <div className="bf-panel" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <h3 className="font-display" style={{ margin: 0, fontSize: '1rem' }}>Custom Prompt Modifiers</h3>
            <div style={{ display: 'flex', gap: '8px' }}>
              <input
                className="bf-input"
                placeholder="e.g. Kodak Portra 400"
                value={newModifier}
                onChange={(e) => setNewModifier(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && newModifier.trim()) {
                    addCustomModifier(newModifier.trim());
                    setNewModifier('');
                    toast.success('Modifier added.');
                  }
                }}
              />
              <Button
                variant="primary"
                size="sm"
                icon={<Plus size={14} />}
                onClick={() => {
                  if (!newModifier.trim()) return;
                  addCustomModifier(newModifier.trim());
                  setNewModifier('');
                  toast.success('Modifier added.');
                }}
              >
                Add
              </Button>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {customModifiers.length === 0 ? (
                <span style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>No custom modifiers yet.</span>
              ) : (
                customModifiers.map((m) => (
                  <span key={m} className="bf-pill bf-pill-amber">
                    {m}
                    <button
                      type="button"
                      onClick={() => deleteCustomModifier(m)}
                      style={{ background: 'none', border: 'none', color: 'var(--accent-danger)', cursor: 'pointer', padding: '0 0 0 4px' }}
                    >
                      ×
                    </button>
                  </span>
                ))
              )}
            </div>
          </div>

          <div className="bf-panel" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <h3 className="font-display" style={{ margin: 0, fontSize: '1rem' }}>Custom Categories</h3>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 56px 56px', gap: '8px' }}>
              <input className="bf-input" placeholder="e.g. Product Ads" value={catLabel} onChange={(e) => setCatLabel(e.target.value)} />
              <input className="bf-input" style={{ textAlign: 'center' }} value={catIcon} onChange={(e) => setCatIcon(e.target.value)} />
              <input type="color" className="bf-input" style={{ padding: '4px', height: '38px' }} value={catColor} onChange={(e) => setCatColor(e.target.value)} />
            </div>
            <Button
              variant="primary"
              size="sm"
              style={{ alignSelf: 'flex-start' }}
              onClick={async () => {
                if (!catLabel.trim()) return;
                await addCustomCategory({ label: catLabel.trim(), icon: catIcon, color: catColor });
                setCatLabel('');
                toast.success('Category added.');
              }}
            >
              Add Category
            </Button>
            {customCategories.map((c) => (
              <div key={c.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 10px', borderRadius: '6px', background: 'var(--bg-primary)', border: '1px solid var(--border-subtle)' }}>
                <span style={{ fontSize: '13px' }}>{c.icon} {c.label}</span>
                <button type="button" className="bf-dialog-close" style={{ color: 'var(--accent-danger)' }} onClick={() => deleteCustomCategory(c.id)}>
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'data' && (
        <div className="studio-equal-grid">
          <div className="bf-panel" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <h3 className="font-display" style={{ margin: 0, fontSize: '1rem' }}>Backup & Restore</h3>
            <p style={{ margin: 0, fontSize: '12.5px', color: 'var(--text-secondary)' }}>
              Export every project, frame, character sheet, chat log, and setting to a single JSON file.
            </p>
            <Button variant="primary" size="sm" icon={<Download size={14} />} onClick={handleExportBackup} style={{ alignSelf: 'flex-start' }}>
              Export Full Backup (.json)
            </Button>
            <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: '12px' }}>
              <label className="bf-label">Restore from Backup JSON</label>
              <label className="frame-dropzone" style={{ cursor: 'pointer', padding: '16px' }}>
                <Upload size={18} style={{ color: 'var(--text-muted)' }} />
                <span style={{ fontSize: '12.5px', color: 'var(--text-secondary)' }}>Choose backup .json file</span>
                <input type="file" accept=".json" style={{ display: 'none' }} onChange={handleSelectBackupFile} />
              </label>
            </div>
          </div>

          <div className="bf-panel" style={{ borderLeft: '4px solid var(--accent-danger)', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <h3 className="font-display" style={{ margin: 0, fontSize: '1rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <ShieldAlert size={16} style={{ color: 'var(--accent-danger)' }} /> Danger Zone
            </h3>
            <Button variant="danger" size="sm" style={{ alignSelf: 'flex-start' }} onClick={() => setConfirmAction({ type: 'reset_presets' })}>
              Reset Custom Presets
            </Button>
            <Button variant="danger" size="sm" style={{ alignSelf: 'flex-start' }} onClick={() => setConfirmAction({ type: 'clear_db' })}>
              Clear Entire Local Database
            </Button>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(confirmAction)}
        title={
          confirmAction?.type === 'clear_db'
            ? 'Clear Local Database'
            : confirmAction?.type === 'import_backup'
            ? 'Overwrite & Restore Backup'
            : 'Reset Custom Presets'
        }
        message={
          confirmAction?.type === 'clear_db'
            ? 'This permanently deletes ALL projects, frames, characters, chats, and API keys from this browser.'
            : confirmAction?.type === 'import_backup'
            ? 'Importing this backup replaces all current local projects, characters, chats, and settings. Continue?'
            : 'Delete all custom categories and prompt modifiers? Your API keys will stay safe.'
        }
        confirmLabel={
          confirmAction?.type === 'import_backup' ? 'Restore Backup' : 'Confirm'
        }
        onCancel={() => setConfirmAction(null)}
        onConfirm={executeConfirmedAction}
      />
    </div>
  );
};

export default SettingsPage;
