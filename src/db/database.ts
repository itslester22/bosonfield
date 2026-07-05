import Dexie, { Table } from 'dexie';
import { Project } from '../types/project';
import { Character } from '../types/character';
import { AppSettings } from '../types/settings';

export interface ChatMessage {
  id: string;
  projectId: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: Date;
  tokensUsed?: number;
}

export const DEFAULT_SETTINGS: AppSettings = {
  api: {
    providers: [
      {
        id: 'gemini',
        name: 'Gemini (OpenAI-compatible)',
        apiKey: '',
        baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
        model: 'gemini-2.5-flash',
        temperature: 0.7,
        maxTokens: 8192,
      },
      {
        id: 'openrouter',
        name: 'OpenRouter',
        apiKey: '',
        baseUrl: 'https://openrouter.ai/api/v1',
        model: 'google/gemini-2.5-flash',
        temperature: 0.7,
        maxTokens: 8192,
      },
      {
        id: 'ollama',
        name: 'Local Ollama (Ollama/LM Studio)',
        apiKey: 'ollama',
        baseUrl: 'http://localhost:11434/v1',
        model: 'llama3',
        temperature: 0.7,
        maxTokens: 4096,
      },
      {
        id: 'custom_openai',
        name: 'Custom OpenAI-Compatible Endpoint',
        apiKey: '',
        baseUrl: 'https://api.openai.com/v1',
        model: 'gpt-4o-mini',
        temperature: 0.7,
        maxTokens: 4096,
      },
      {
        id: '9router',
        name: '9Router (Local Unified Proxy)',
        apiKey: '9router',
        baseUrl: 'http://localhost:20128/v1',
        model: 'claude-3-5-sonnet',
        temperature: 0.7,
        maxTokens: 8192,
      }
    ],
    activeProviderId: 'gemini',
  },
  ui: {
    theme: 'dark',
    accentColor: '#7c5cfc',
    sidebarCollapsed: false,
  },
  defaults: {
    sceneDuration: 10,
    sceneCount: 6,
    platform: 'tiktok',
    imageGenerator: 'gemini',
    videoGenerator: 'veo',
  }
};

export class VideoStudioDatabase extends Dexie {
  projects!: Table<Project>;
  characters!: Table<Character>;
  chatMessages!: Table<ChatMessage>;
  settings!: Table<{ key: string; value: any }>;

  constructor() {
    super('VideoStudioDatabase');
    this.version(1).stores({
      projects: 'id, name, status, createdAt',
      characters: 'id, name, alias, createdAt',
      chatMessages: 'id, projectId, timestamp',
      settings: 'key',
    });
  }
}

export const db = new VideoStudioDatabase();

// Seed function to initialize default settings
export async function seedDatabase() {
  const existingSettings = await db.settings.get('app_settings');
  if (!existingSettings) {
    await db.settings.put({ key: 'app_settings', value: DEFAULT_SETTINGS });
    console.log('Seeded default application settings.');
  }
}
