import { create } from 'zustand';
import { AppSettings, ApiProvider } from '../types/settings';
import { db, DEFAULT_SETTINGS } from '../db/database';

interface SettingsState {
  settings: AppSettings;
  isLoading: boolean;
  loadSettings: () => Promise<void>;
  updateSettings: (updater: (prev: AppSettings) => AppSettings) => Promise<void>;
  getActiveProvider: () => ApiProvider;
  testConnection: () => Promise<{ success: boolean; model: string; error?: string }>;
}

function getProxyUrl(baseUrl: string): string {
  const isDev = import.meta.env.DEV;
  if (!isDev) {
    return `${baseUrl}/chat/completions`;
  }
  
  const cleanUrl = baseUrl.trim();
  const match = cleanUrl.match(/^(https?):\/\/([^\/]+)(.*)$/);
  if (match) {
    const protocol = match[1];
    const host = match[2];
    const rest = match[3];
    return `/api/proxy/${protocol}/${host}${rest}/chat/completions`;
  }
  
  return `${baseUrl}/chat/completions`;
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  settings: DEFAULT_SETTINGS,
  isLoading: true,

  loadSettings: async () => {
    set({ isLoading: true });
    try {
      const data = await db.settings.get('app_settings');
      if (data) {
        // Merge loaded settings with DEFAULT_SETTINGS to ensure newly introduced provider configs exist
        const savedSettings = data.value;
        const mergedProviders = [...DEFAULT_SETTINGS.api.providers];
        
        savedSettings.api.providers.forEach((saved: any) => {
          const idx = mergedProviders.findIndex((p) => p.id === saved.id);
          if (idx !== -1) {
            mergedProviders[idx] = saved; // Keep user credentials/settings
          } else {
            mergedProviders.push(saved);
          }
        });

        const mergedSettings = {
          ...savedSettings,
          api: {
            ...savedSettings.api,
            providers: mergedProviders,
          }
        };

        set({ settings: mergedSettings, isLoading: false });
      } else {
        await db.settings.put({ key: 'app_settings', value: DEFAULT_SETTINGS });
        set({ settings: DEFAULT_SETTINGS, isLoading: false });
      }
    } catch (error) {
      console.error('Failed to load settings:', error);
      set({ isLoading: false });
    }
  },

  updateSettings: async (updater) => {
    const nextSettings = updater(get().settings);
    set({ settings: nextSettings });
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

  testConnection: async () => {
    const provider = get().getActiveProvider();
    if (!provider.apiKey && provider.id !== 'ollama') {
      return { success: false, model: '', error: 'API key is required.' };
    }

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      
      if (provider.apiKey) {
        headers['Authorization'] = `Bearer ${provider.apiKey}`;
      }

      // Construct request body — explicitly disable streaming for the connection test
      const body = {
        model: provider.model,
        messages: [{ role: 'user', content: 'Say the word pong.' }],
        max_tokens: 16,
        temperature: 0.1,
        stream: false,
      };

      // Perform request
      const url = getProxyUrl(provider.baseUrl);
      const response = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        const errorText = await response.text();
        return {
          success: false,
          model: provider.model,
          error: `HTTP ${response.status}: ${errorText || 'Unknown API error'}`,
        };
      }

      // Read raw text — some providers (9Router, etc.) may stream even when stream:false
      const rawText = await response.text();
      
      // Try to parse as plain JSON first
      try {
        const resJson = JSON.parse(rawText);
        const content = resJson.choices?.[0]?.message?.content?.trim();
        return {
          success: true,
          model: resJson.model || provider.model,
          ...(content ? {} : { error: `Model replied: "${content}"` }),
        };
      } catch {
        // Not plain JSON — try to parse as SSE stream (data: {...})
        const sseLines = rawText.split('\n').filter((l) => l.startsWith('data:') && !l.includes('[DONE]'));
        if (sseLines.length > 0) {
          try {
            const firstChunk = JSON.parse(sseLines[0].replace(/^data:\s*/, ''));
            const model = firstChunk.model || provider.model;
            return { success: true, model };
          } catch {
            // SSE present but can't parse — still a successful connection
            return { success: true, model: provider.model };
          }
        }
        
        // Has a response body but it's neither JSON nor SSE — still counts as connected
        if (rawText.trim().length > 0) {
          return { success: true, model: provider.model };
        }

        return {
          success: false,
          model: provider.model,
          error: `Unexpected response format: ${rawText.slice(0, 120)}`,
        };
      }
    } catch (err: any) {
      return {
        success: false,
        model: provider.model,
        error: err.message || 'Network error.',
      };
    }
  },
}));
