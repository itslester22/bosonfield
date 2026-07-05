export type Platform = 'youtube_shorts' | 'tiktok' | 'instagram_reels' | 'youtube' | 'custom';

export interface ApiProvider {
  id: string;
  name: string; // "Gemini", "OpenRouter", "Local Ollama"
  apiKey: string;
  baseUrl: string;
  model: string;
  temperature: number;
  maxTokens: number;
}

export interface AppSettings {
  api: {
    providers: ApiProvider[];
    activeProviderId: string;
  };
  ui: {
    theme: 'dark' | 'light' | 'system';
    accentColor: string;
    sidebarCollapsed: boolean;
  };
  defaults: {
    sceneDuration: number;
    sceneCount: number;
    platform: Platform;
    imageGenerator: string;
    videoGenerator: string;
  };
}
