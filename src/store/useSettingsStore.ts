import { create } from 'zustand';
import { AppSettings, ApiProvider } from '../types/settings';
import { db, DEFAULT_SETTINGS } from '../db/database';

export type ConnectionStatus = 'idle' | 'ready' | 'ok' | 'fail';

interface SettingsState {
  settings: AppSettings;
  isLoading: boolean;
  connectionStatus: ConnectionStatus;
  connectionError: string | null;
  lastTestedAt: number | null;
  loadSettings: () => Promise<void>;
  updateSettings: (updater: (prev: AppSettings) => AppSettings) => Promise<void>;
  getActiveProvider: () => ApiProvider;
  setConnectionStatus: (status: ConnectionStatus, error?: string | null) => void;
  testConnection: () => Promise<{ success: boolean; model: string; error?: string }>;
}

function getProxyUrl(baseUrl: string): string {
  const isDev = import.meta.env.DEV;
  const cleanUrl = baseUrl.trim().replace(/\/+$/, '');
  if (!isDev) {
    return `${cleanUrl}/chat/completions`;
  }

  const match = cleanUrl.match(/^(https?):\/\/([^/]+)(.*)$/);
  if (match) {
    const [, protocol, host, rest] = match;
    return `/api/proxy/${protocol}/${host}${rest}/chat/completions`;
  }

  return `${cleanUrl}/chat/completions`;
}

export function formatNetworkError(err: any, provider: ApiProvider): string {
  const msg = String(err?.message || 'Network error.');
  if (/failed to fetch|networkerror|load failed/i.test(msg)) {
    if (provider.id === 'ollama') {
      return `Cannot reach Ollama at ${provider.baseUrl}. Ensure Ollama is running and start it with OLLAMA_ORIGINS="*" (CORS required for browser apps).`;
    }
    if (provider.id === '9router') {
      return `Cannot reach 9Router at ${provider.baseUrl}. Start your local proxy or switch to Gemini in Settings.`;
    }
    if (!import.meta.env.DEV) {
      return `Network/CORS blocked calling ${provider.baseUrl} directly from the browser. Verify the endpoint allows browser CORS or run locally via Vite dev server.`;
    }
    return `Network error reaching ${provider.baseUrl}. Check your internet connection or endpoint URL.`;
  }
  return msg;
}

function deriveInitialStatus(settings: AppSettings): ConnectionStatus {
  const provider =
    settings.api.providers.find((p) => p.id === settings.api.activeProviderId) ||
    settings.api.providers[0];
  if (!provider) return 'idle';
  if (!provider.model?.trim()) return 'idle';
  if (provider.id === 'ollama' || provider.id === '9router') return 'ready';
  return provider.apiKey?.trim() ? 'ready' : 'idle';
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  settings: DEFAULT_SETTINGS,
  isLoading: true,
  connectionStatus: 'idle',
  connectionError: null,
  lastTestedAt: null,

  loadSettings: async () => {
    set({ isLoading: true });
    try {
      const data = await db.settings.get('app_settings');
      if (data) {
        const savedSettings = data.value as AppSettings;
        const mergedProviders = DEFAULT_SETTINGS.api.providers.map((def) => {
          const saved = savedSettings.api?.providers?.find((p) => p.id === def.id);
          if (!saved) return def;
          // Preserve user credentials while updating friendly display labels for renamed defaults
          return {
            ...def,
            ...saved,
            name: def.id === '9router' ? def.name : saved.name || def.name,
          };
        });

        savedSettings.api?.providers?.forEach((saved) => {
          if (!mergedProviders.some((p) => p.id === saved.id)) {
            mergedProviders.push(saved);
          }
        });

        const mergedSettings: AppSettings = {
          ...DEFAULT_SETTINGS,
          ...savedSettings,
          api: {
            ...DEFAULT_SETTINGS.api,
            ...savedSettings.api,
            providers: mergedProviders,
          },
          ui: {
            ...DEFAULT_SETTINGS.ui,
            ...savedSettings.ui,
          },
          defaults: {
            ...DEFAULT_SETTINGS.defaults,
            ...savedSettings.defaults,
          },
        };

        set({
          settings: mergedSettings,
          isLoading: false,
          connectionStatus: deriveInitialStatus(mergedSettings),
          connectionError: null,
        });
      } else {
        await db.settings.put({ key: 'app_settings', value: DEFAULT_SETTINGS });
        set({
          settings: DEFAULT_SETTINGS,
          isLoading: false,
          connectionStatus: 'idle',
          connectionError: null,
        });
      }
    } catch (error) {
      console.error('Failed to load settings:', error);
      set({ isLoading: false });
    }
  },

  updateSettings: async (updater) => {
    const prev = get().settings;
    const nextSettings = updater(prev);
    const prevProvider = prev.api.providers.find((p) => p.id === prev.api.activeProviderId);
    const nextProvider = nextSettings.api.providers.find(
      (p) => p.id === nextSettings.api.activeProviderId
    );
    const providerChanged =
      prev.api.activeProviderId !== nextSettings.api.activeProviderId ||
      prevProvider?.apiKey !== nextProvider?.apiKey ||
      prevProvider?.baseUrl !== nextProvider?.baseUrl ||
      prevProvider?.model !== nextProvider?.model;

    set({
      settings: nextSettings,
      ...(providerChanged
        ? {
            connectionStatus: deriveInitialStatus(nextSettings),
            connectionError: null,
          }
        : {}),
    });

    try {
      await db.settings.put({ key: 'app_settings', value: nextSettings });
    } catch (error) {
      console.error('Failed to save settings:', error);
    }
  },

  getActiveProvider: () => {
    const { providers, activeProviderId } = get().settings.api;
    const provider = providers.find((p) => p.id === activeProviderId);
    return provider || providers[0];
  },

  setConnectionStatus: (status, error = null) => {
    set({
      connectionStatus: status,
      connectionError: error,
      ...(status === 'ok' || status === 'fail' ? { lastTestedAt: Date.now() } : {}),
    });
  },

  testConnection: async () => {
    const provider = get().getActiveProvider();
    if (!provider.apiKey && provider.id !== 'ollama' && provider.id !== '9router') {
      const error = 'API key is required.';
      set({ connectionStatus: 'fail', connectionError: error, lastTestedAt: Date.now() });
      return { success: false, model: provider.model, error };
    }
    if (!provider.model?.trim()) {
      const error = 'Model ID is required. Enter a model name in Settings.';
      set({ connectionStatus: 'fail', connectionError: error, lastTestedAt: Date.now() });
      return { success: false, model: '', error };
    }

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (provider.apiKey) {
        headers['Authorization'] = `Bearer ${provider.apiKey}`;
      }

      const body = {
        model: provider.model,
        messages: [{ role: 'user', content: 'Say the word pong.' }],
        max_tokens: 16,
        temperature: 0.1,
        stream: false,
      };

      const url = getProxyUrl(provider.baseUrl);
      const response = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        const errorText = await response.text();
        const error = `HTTP ${response.status}: ${errorText.slice(0, 200) || 'Unknown API error'}`;
        set({ connectionStatus: 'fail', connectionError: error, lastTestedAt: Date.now() });
        return { success: false, model: provider.model, error };
      }

      const rawText = await response.text();

      try {
        const resJson = JSON.parse(rawText);
        const model = resJson.model || provider.model;
        set({ connectionStatus: 'ok', connectionError: null, lastTestedAt: Date.now() });
        return { success: true, model };
      } catch {
        const sseLines = rawText
          .split('\n')
          .filter((l) => l.startsWith('data:') && !l.includes('[DONE]'));
        if (sseLines.length > 0) {
          try {
            const firstChunk = JSON.parse(sseLines[0].replace(/^data:\s*/, ''));
            const model = firstChunk.model || provider.model;
            set({ connectionStatus: 'ok', connectionError: null, lastTestedAt: Date.now() });
            return { success: true, model };
          } catch {
            set({ connectionStatus: 'ok', connectionError: null, lastTestedAt: Date.now() });
            return { success: true, model: provider.model };
          }
        }
        if (rawText.trim().length > 0) {
          set({ connectionStatus: 'ok', connectionError: null, lastTestedAt: Date.now() });
          return { success: true, model: provider.model };
        }
        const error = `Unexpected response format: ${rawText.slice(0, 120)}`;
        set({ connectionStatus: 'fail', connectionError: error, lastTestedAt: Date.now() });
        return { success: false, model: provider.model, error };
      }
    } catch (err: any) {
      const error = formatNetworkError(err, provider);
      set({ connectionStatus: 'fail', connectionError: error, lastTestedAt: Date.now() });
      return { success: false, model: provider.model, error };
    }
  },
}));
