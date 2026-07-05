import React, { useEffect, useState } from 'react';
import { useSettingsStore } from '../store/useSettingsStore';
import { usePresetStore } from '../store/usePresetStore';
import { useUIStore } from '../store/useUIStore';
import { Card } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { Input } from '../components/common/Input';
import { Select } from '../components/common/Select';
import { Badge } from '../components/common/Badge';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { CheckCircle2, AlertCircle, Wifi, Plus, Trash2, Key, Sliders, Layout, ShieldAlert, Download, Upload, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { db } from '../db/database';

export const SettingsPage: React.FC = () => {
  const { settings, isLoading, loadSettings, updateSettings, testConnection, getActiveProvider } = useSettingsStore();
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

  // Form states for active provider
  const [providerName, setProviderName] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [baseUrl, setBaseUrl] = useState('');
  const [model, setModel] = useState('');
  const [temperature, setTemperature] = useState(0.7);
  const [maxTokens, setMaxTokens] = useState(8192);

  // Custom Category form
  const [catLabel, setCatLabel] = useState('');
  const [catIcon, setCatIcon] = useState('🎬');
  const [catColor, setCatColor] = useState('#7c5cfc');

  // Custom Modifier form
  const [newModifier, setNewModifier] = useState('');

  useEffect(() => {
    loadSettings();
    loadCustomPresets();
    setActivePage('settings');
  }, [loadSettings, loadCustomPresets, setActivePage]);

  // Sync form inputs with active provider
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
    return <LoadingSpinner label="Loading system configurations..." />;
  }

  const handleUpdateProvider = async () => {
    await updateSettings((prev) => {
      const nextProviders = prev.api.providers.map((p) => {
        if (p.id === prev.api.activeProviderId) {
          return {
            ...p,
            name: providerName,
            apiKey,
            baseUrl,
            model,
            temperature,
            maxTokens,
          };
        }
        return p;
      });
      return {
        ...prev,
        api: {
          ...prev.api,
          providers: nextProviders,
        },
      };
    });
    
    toast.success('API configuration saved successfully!');
    setTestResult(null);
  };

  const handleTestConnection = async () => {
    setTestingConn(true);
    setTestResult(null);
    toast.loading('Testing API endpoint connection health...');
    
    try {
      const res = await testConnection();
      setTestResult(res);
      toast.dismiss();
      if (res.success) {
        toast.success(`Connection healthy! Active model: ${res.model}`);
      } else {
        toast.error(`Connection failed: ${res.error}`);
      }
    } catch (err: any) {
      toast.dismiss();
      toast.error('Connection test failed.');
    } finally {
      setTestingConn(false);
    }
  };

  const handleAddCategory = async () => {
    if (!catLabel.trim()) {
      toast.error('Category Label is required.');
      return;
    }
    await addCustomCategory({
      label: catLabel,
      icon: catIcon,
      color: catColor,
    });
    setCatLabel('');
    toast.success('Custom category added!');
  };

  const handleAddModifier = async () => {
    const clean = newModifier.trim();
    if (!clean) return;
    await addCustomModifier(clean);
    setNewModifier('');
    toast.success('Custom keyword modifier added!');
  };

  // Full Database Backup Export
  const handleExportBackup = async () => {
    try {
      const projects = await db.projects.toArray();
      const characters = await db.characters.toArray();
      const chatMessages = await db.chatMessages.toArray();
      const settingsData = await db.settings.toArray();

      const backup = {
        version: 1,
        exportedAt: new Date().toISOString(),
        projects,
        characters,
        chatMessages,
        settings: settingsData,
      };

      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `director_studio_backup_${Date.now()}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success('Full database backup exported successfully!');
    } catch (err) {
      console.error(err);
      toast.error('Failed to export system backup.');
    }
  };

  // Full Database Backup Import
  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const backup = JSON.parse(reader.result as string);
        if (!backup.version || !backup.projects || !backup.characters) {
          toast.error('Invalid backup file structure.');
          return;
        }

        if (confirm('Importing this backup will overwrite ALL current projects, characters, settings, and chat logs. Proceed?')) {
          toast.loading('Clearing tables and restoring backup records...');
          
          await db.projects.clear();
          await db.characters.clear();
          await db.chatMessages.clear();
          await db.settings.clear();

          // Restore settings
          if (backup.settings) {
            for (const s of backup.settings) {
              await db.settings.put(s);
            }
          }
          
          // Restore characters
          if (backup.characters) {
            for (const c of backup.characters) {
              // Convert string dates back to Date objects
              await db.characters.put({
                ...c,
                createdAt: new Date(c.createdAt),
                updatedAt: new Date(c.updatedAt),
              });
            }
          }

          // Restore projects
          if (backup.projects) {
            for (const p of backup.projects) {
              await db.projects.put({
                ...p,
                createdAt: new Date(p.createdAt),
                updatedAt: new Date(p.updatedAt),
              });
            }
          }

          // Restore messages
          if (backup.chatMessages) {
            for (const msg of backup.chatMessages) {
              await db.chatMessages.put({
                ...msg,
                timestamp: new Date(msg.timestamp),
              });
            }
          }

          toast.dismiss();
          toast.success('Database backup restored successfully! Reloading page...');
          setTimeout(() => window.location.reload(), 1500);
        }
      } catch (err) {
        toast.dismiss();
        console.error(err);
        toast.error('Import failed. Invalid JSON structure.');
      }
    };
    reader.readAsText(file);
  };

  const handleResetToDefaults = async () => {
    if (confirm('Resetting presets will delete all custom categories and modifiers. API keys will NOT be deleted. Proceed?')) {
      await resetToDefaults();
      toast.success('Custom categories and modifiers reset to defaults.');
      window.location.reload();
    }
  };

  return (
    <div className="animate-fade-in flex flex-col gap-lg w-full" style={{ paddingBottom: 'var(--space-2xl)' }}>
      {/* Header */}
      <div style={{ borderBottom: '1px solid var(--border-subtle)', paddingBottom: 'var(--space-md)' }}>
        <h2 style={{ fontSize: 'var(--text-xl)' }}>⚙ System Configuration</h2>
        <p style={{ color: 'var(--text-secondary)', fontSize: 'var(--text-sm)', marginTop: 'var(--space-xs)' }}>
          Configure API connection endpoints, manage visual keywords, and backup database assets.
        </p>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 'var(--space-sm)', borderBottom: '1px solid var(--border-subtle)' }}>
        <button
          onClick={() => setActiveTab('api')}
          style={{
            padding: '10px var(--space-md)',
            borderBottom: activeTab === 'api' ? '2px solid var(--accent-primary)' : '2px solid transparent',
            color: activeTab === 'api' ? 'var(--text-primary)' : 'var(--text-secondary)',
            fontWeight: activeTab === 'api' ? 600 : 500,
            fontSize: 'var(--text-sm)',
            cursor: 'pointer',
          }}
        >
          API Config & Models
        </button>
        <button
          onClick={() => setActiveTab('presets')}
          style={{
            padding: '10px var(--space-md)',
            borderBottom: activeTab === 'presets' ? '2px solid var(--accent-primary)' : '2px solid transparent',
            color: activeTab === 'presets' ? 'var(--text-primary)' : 'var(--text-secondary)',
            fontWeight: activeTab === 'presets' ? 600 : 500,
            fontSize: 'var(--text-sm)',
            cursor: 'pointer',
          }}
        >
          Custom Presets & Tags
        </button>
        <button
          onClick={() => setActiveTab('data')}
          style={{
            padding: '10px var(--space-md)',
            borderBottom: activeTab === 'data' ? '2px solid var(--accent-primary)' : '2px solid transparent',
            color: activeTab === 'data' ? 'var(--text-primary)' : 'var(--text-secondary)',
            fontWeight: activeTab === 'data' ? 600 : 500,
            fontSize: 'var(--text-sm)',
            cursor: 'pointer',
          }}
        >
          Data Backup
        </button>
      </div>

      {/* API Config Tab */}
      {activeTab === 'api' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: 'var(--space-xl)', alignItems: 'flex-start' }}>
          {/* Active provider form */}
          <Card style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-md)' }}>
            <h3 style={{ fontSize: 'var(--text-base)', display: 'flex', alignItems: 'center', gap: '6px', margin: 0 }}>
              <Key size={18} style={{ color: 'var(--accent-primary)' }} />
              API Routing Layer
            </h3>
            
            <Select
              label="Active AI Provider"
              value={settings.api.activeProviderId}
              onChange={(e) => {
                const activeId = e.target.value;
                updateSettings((prev) => ({
                  ...prev,
                  api: {
                    ...prev.api,
                    activeProviderId: activeId,
                  },
                }));
              }}
              options={settings.api.providers.map((p) => ({ value: p.id, label: p.name }))}
            />

            <Input
              label="Provider Alias Name"
              value={providerName}
              onChange={(e) => setProviderName(e.target.value)}
            />

            <Input
              label="API Endpoint Base URL"
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              placeholder="https://..."
            />

            <Input
              label="API Key / Pass Token"
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder={provider.id === 'ollama' ? 'No key required' : 'Enter your secret token...'}
            />

            <Input
              label="Target LLM Model Identifier"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              placeholder="e.g. gemini-2.5-flash"
            />

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-md)' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-xs)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 'var(--text-xs)' }}>
                  <span>Temperature (Creativity)</span>
                  <strong>{temperature}</strong>
                </div>
                <input
                  type="range"
                  min="0.1"
                  max="1.5"
                  step="0.1"
                  value={temperature}
                  onChange={(e) => setTemperature(parseFloat(e.target.value))}
                  style={{ accentColor: 'var(--accent-primary)', width: '100%', marginTop: '6px' }}
                />
              </div>

              <Input
                label="Max Response Tokens"
                type="number"
                value={maxTokens}
                onChange={(e) => setMaxTokens(parseInt(e.target.value) || 2048)}
              />
            </div>

            <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 'var(--space-md)', display: 'flex', gap: 'var(--space-sm)', justifyContent: 'flex-end' }}>
              <Button variant="secondary" onClick={handleTestConnection} disabled={testingConn}>
                {testingConn ? <RefreshCw className="animate-spin" size={14} /> : <Wifi size={14} style={{ marginRight: '4px' }} />}
                Test Connection
              </Button>
              <Button variant="primary" onClick={handleUpdateProvider}>
                Save Settings
              </Button>
            </div>
          </Card>

          {/* Test connection report */}
          <div className="flex flex-col gap-md">
            {testResult && (
              <Card style={{ borderLeft: `4px solid ${testResult.success ? 'var(--accent-success)' : 'var(--accent-danger)'}`, display: 'flex', flexDirection: 'column', gap: 'var(--space-sm)' }}>
                <h4 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '6px' }}>
                  {testResult.success ? (
                    <CheckCircle2 size={18} style={{ color: 'var(--accent-success)' }} />
                  ) : (
                    <AlertCircle size={18} style={{ color: 'var(--accent-danger)' }} />
                  )}
                  Endpoint Health Report
                </h4>
                <div style={{ fontSize: 'var(--text-xs)', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <div>Model Checked: <strong>{testResult.model}</strong></div>
                  <div>Status: <strong style={{ color: testResult.success ? 'var(--accent-success)' : 'var(--accent-danger)' }}>{testResult.success ? 'Healthy Connection' : 'Connection Failed'}</strong></div>
                  {!testResult.success && (
                    <div style={{ marginTop: 'var(--space-xs)', color: 'var(--text-muted)', backgroundColor: 'var(--bg-primary)', padding: 'var(--space-xs) var(--space-sm)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)', whiteSpace: 'pre-wrap', fontFamily: 'var(--font-mono)' }}>
                      {testResult.error}
                    </div>
                  )}
                </div>
              </Card>
            )}

            <Card style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-xs)', fontSize: 'var(--text-xs)' }}>
              <h4 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Sliders size={14} style={{ color: 'var(--accent-secondary)' }} />
                Provider Setup Guide
              </h4>
              <p>For <strong>Google Gemini</strong>:</p>
              <ul style={{ listStyleType: 'disc', paddingLeft: 'var(--space-md)', color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: '2px' }}>
                <li>Base URL: <code>https://generativelanguage.googleapis.com/v1beta/openai</code></li>
                <li>Model: <code>gemini-2.5-flash</code> or <code>gemini-2.5-pro</code></li>
                <li>Enter your Gemini API key in the key field.</li>
              </ul>
              
              <p style={{ marginTop: 'var(--space-xs)' }}>For <strong>Local Ollama</strong>:</p>
              <ul style={{ listStyleType: 'disc', paddingLeft: 'var(--space-md)', color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: '2px' }}>
                <li>Base URL: <code>http://localhost:11434/v1</code></li>
                <li>Model: <code>llama3</code>, <code>mistral</code>, or your loaded LLM tag</li>
                <li>Enter <code>ollama</code> in the key field.</li>
              </ul>

              <p style={{ marginTop: 'var(--space-xs)' }}>For <strong>Custom OpenAI-Compatible</strong>:</p>
              <ul style={{ listStyleType: 'disc', paddingLeft: 'var(--space-md)', color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: '2px' }}>
                <li>Configure any compatible endpoint (DeepSeek, Groq, local vLLM, etc.).</li>
                <li>Enter your specific Base URL, model identifier, and API auth key.</li>
              </ul>

              <p style={{ marginTop: 'var(--space-xs)' }}>For <strong>9Router (Local Proxy)</strong>:</p>
              <ul style={{ listStyleType: 'disc', paddingLeft: 'var(--space-md)', color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: '2px' }}>
                <li>Base URL: <code>http://localhost:20128/v1</code></li>
                <li>Model: <code>claude-3-5-sonnet</code>, <code>gpt-4o</code>, or standard routing tag</li>
                <li>Enter <code>9router</code> in the key field.</li>
              </ul>
            </Card>
          </div>
        </div>
      )}

      {/* Presets Config Tab */}
      {activeTab === 'presets' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.2fr', gap: 'var(--space-xl)', alignItems: 'flex-start' }}>
          {/* Custom modifier list */}
          <Card style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-sm)' }}>
            <h3 style={{ fontSize: 'var(--text-base)', borderBottom: '1px solid var(--border-subtle)', paddingBottom: 'var(--space-sm)', display: 'flex', alignItems: 'center', gap: '6px', margin: 0 }}>
              <Layout size={18} style={{ color: 'var(--accent-primary)' }} />
              Custom Keywords Modifiers
            </h3>

            {/* Input custom modifiers */}
            <div style={{ display: 'flex', gap: 'var(--space-xs)' }}>
              <input
                type="text"
                placeholder="Enter custom prompt tag..."
                value={newModifier}
                onChange={(e) => setNewModifier(e.target.value)}
                style={{
                  flex: 1,
                  padding: '8px 12px',
                  backgroundColor: 'var(--bg-tertiary)',
                  border: '1px solid var(--border-default)',
                  borderRadius: 'var(--radius-sm)',
                  color: 'var(--text-primary)',
                  fontSize: 'var(--text-sm)',
                  outline: 'none',
                }}
              />
              <Button onClick={handleAddModifier}>
                <Plus size={16} />
              </Button>
            </div>

            {customModifiers.length === 0 ? (
              <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>No custom prompt keywords added yet.</p>
            ) : (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                {customModifiers.map((mod) => (
                  <Badge key={mod}>
                    {mod}
                    <button
                      onClick={() => deleteCustomModifier(mod)}
                      style={{ border: 'none', background: 'none', color: 'var(--accent-danger)', marginLeft: '6px', fontSize: '10px', cursor: 'pointer' }}
                    >
                      ×
                    </button>
                  </Badge>
                ))}
              </div>
            )}
          </Card>

          {/* Custom categories editor */}
          <Card style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-sm)' }}>
            <h3 style={{ fontSize: 'var(--text-base)', borderBottom: '1px solid var(--border-subtle)', paddingBottom: 'var(--space-sm)', display: 'flex', alignItems: 'center', gap: '6px', margin: 0 }}>
              <Layout size={18} style={{ color: 'var(--accent-primary)' }} />
              Custom Content Categories
            </h3>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr auto auto', gap: 'var(--space-xs)', alignItems: 'flex-end' }}>
              <Input
                label="Category Label"
                placeholder="e.g. Cinematic Ads"
                value={catLabel}
                onChange={(e) => setCatLabel(e.target.value)}
                style={{ marginBottom: 0 }}
              />
              <Input
                label="Emoji"
                value={catIcon}
                onChange={(e) => setCatIcon(e.target.value)}
                style={{ width: '48px', marginBottom: 0, textAlign: 'center' }}
              />
              <Input
                label="Color"
                type="color"
                value={catColor}
                onChange={(e) => setCatColor(e.target.value)}
                style={{ width: '48px', height: '36px', padding: '2px', marginBottom: 0 }}
              />
            </div>
            
            <Button variant="primary" onClick={handleAddCategory} style={{ alignSelf: 'flex-end' }}>
              Add Category
            </Button>

            {/* List custom categories */}
            <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 'var(--space-sm)' }}>
              <span style={{ fontSize: 'var(--text-xs)', fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: 'var(--space-xs)' }}>Custom Categories List:</span>
              
              {customCategories.length === 0 ? (
                <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>No custom content categories created yet.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-xs)' }}>
                  {customCategories.map((c) => (
                    <div
                      key={c.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: 'var(--space-sm)',
                        backgroundColor: 'var(--bg-primary)',
                        border: '1px solid var(--border-subtle)',
                        borderRadius: 'var(--radius-sm)',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span>{c.icon}</span>
                        <strong style={{ fontSize: 'var(--text-xs)' }}>{c.label}</strong>
                        <span style={{ width: '12px', height: '12px', borderRadius: '50%', backgroundColor: c.color }} />
                      </div>
                      <button
                        onClick={() => deleteCustomCategory(c.id)}
                        style={{ color: 'var(--accent-danger)' }}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Card>
        </div>
      )}

      {/* Data backup tab */}
      {activeTab === 'data' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-xl)', alignItems: 'flex-start' }}>
          {/* Export/Import Backup */}
          <Card style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-md)' }}>
            <h3 style={{ fontSize: 'var(--text-base)', borderBottom: '1px solid var(--border-subtle)', paddingBottom: 'var(--space-sm)', display: 'flex', alignItems: 'center', gap: '6px', margin: 0 }}>
              <Download size={18} style={{ color: 'var(--accent-primary)' }} />
              Database Backups Control
            </h3>
            
            <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}>
              Export full studio records including all projects, scripts, prompts, character cast specs, and conversations log as a single JSON file.
            </p>

            <Button variant="primary" onClick={handleExportBackup} icon={<Download size={14} style={{ marginRight: '6px' }} />}>
              Export Full Database Backup
            </Button>

            <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 'var(--space-md)', marginTop: 'var(--space-xs)' }}>
              <label style={{ fontSize: 'var(--text-xs)', fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: 'var(--space-xs)' }}>
                Import Database Backup File:
              </label>
              
              <div
                style={{
                  border: '2px dashed var(--border-default)',
                  borderRadius: 'var(--radius-sm)',
                  padding: 'var(--space-md)',
                  textAlign: 'center',
                  cursor: 'pointer',
                  position: 'relative',
                }}
              >
                <input
                  type="file"
                  accept=".json"
                  onChange={handleImportBackup}
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    width: '100%',
                    height: '100%',
                    opacity: 0,
                    cursor: 'pointer',
                  }}
                />
                <Upload size={18} style={{ margin: '0 auto 4px auto', color: 'var(--text-muted)' }} />
                <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)', display: 'block' }}>
                  Click to select JSON backup file
                </span>
              </div>
            </div>
          </Card>

          {/* Destructive actions */}
          <Card style={{ borderLeft: '4px solid var(--accent-danger)', display: 'flex', flexDirection: 'column', gap: 'var(--space-md)' }}>
            <h3 style={{ fontSize: 'var(--text-base)', borderBottom: '1px solid var(--border-subtle)', paddingBottom: 'var(--space-sm)', display: 'flex', alignItems: 'center', gap: '6px', margin: 0 }}>
              <ShieldAlert size={18} style={{ color: 'var(--accent-danger)' }} />
              Danger Zone / Factory Resets
            </h3>
            
            <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}>
              Delete custom visual presets, reset mod categories, and clear local memory caches back to seeding templates.
            </p>

            <Button variant="danger" onClick={handleResetToDefaults}>
              Reset Custom Presets to Defaults
            </Button>
            
            <Button
              variant="danger"
              onClick={async () => {
                if (confirm('CAUTION: This will delete ALL projects, character sheets, chat messages logs, and reset API keys. This is irreversible. Proceed?')) {
                  await db.projects.clear();
                  await db.characters.clear();
                  await db.chatMessages.clear();
                  await db.settings.clear();
                  toast.success('Database fully cleared. Reloading page...');
                  setTimeout(() => window.location.reload(), 1500);
                }
              }}
            >
              Clear Entire Local Database
            </Button>
          </Card>
        </div>
      )}
    </div>
  );
};
export default SettingsPage;
