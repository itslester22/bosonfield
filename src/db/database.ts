import Dexie, { Table } from 'dexie';
import { Project } from '../types/project';
import { Character } from '../types/character';
import { AppSettings } from '../types/settings';
import { DEMO_CHARACTER, DEMO_PROJECT } from '../utils/demoProject';

export interface ChatMessage {
  id: string;
  projectId: string;
  sender: 'user' | 'assistant';
  text: string;
  images?: string[];
  timestamp: Date;
  tokensUsed?: number;
}

export interface SceneVideo {
  sceneId: string;
  projectId: string;
  blob: Blob;
  filename: string;
  mimeType: string;
  duration: number;
  width: number;
  height: number;
  updatedAt: Date;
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
        name: 'Local Ollama (Ollama / LM Studio)',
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
        name: '9Router (Advanced Local Proxy)',
        apiKey: '9router',
        baseUrl: 'http://localhost:20128/v1',
        model: 'claude-3-5-sonnet',
        temperature: 0.7,
        maxTokens: 8192,
      },
    ],
    activeProviderId: 'gemini',
  },
  ui: {
    theme: 'dark',
    accentColor: '#e89b3c',
    sidebarCollapsed: false,
  },
  defaults: {
    sceneDuration: 10,
    sceneCount: 6,
    platform: 'youtube_shorts',
    imageGenerator: 'gemini',
    videoGenerator: 'veo',
  },
};

export class VideoStudioDatabase extends Dexie {
  projects!: Table<Project>;
  characters!: Table<Character>;
  chatMessages!: Table<ChatMessage>;
  settings!: Table<{ key: string; value: any }>;
  sceneVideos!: Table<SceneVideo>;

  constructor() {
    super('VideoStudioDatabase');
    this.version(1).stores({
      projects: 'id, name, status, createdAt',
      characters: 'id, name, alias, createdAt',
      chatMessages: 'id, projectId, timestamp',
      settings: 'key',
    });
    this.version(2).stores({
      projects: 'id, name, status, createdAt',
      characters: 'id, name, alias, createdAt',
      chatMessages: 'id, projectId, timestamp',
      settings: 'key',
      sceneVideos: 'sceneId, projectId, updatedAt',
    });
  }
}

export const db = new VideoStudioDatabase();

const DEMO_SEED_FLAG = 'bosonfield_demo_seeded';

export async function seedDatabase() {
  const existingSettings = await db.settings.get('app_settings');
  if (!existingSettings) {
    await db.settings.put({ key: 'app_settings', value: DEFAULT_SETTINGS });
  }

  // Seed a complete sample project once when database is empty so first-time users can explore immediately
  try {
    const alreadySeeded = typeof localStorage !== 'undefined' && localStorage.getItem(DEMO_SEED_FLAG) === '1';
    if (!alreadySeeded) {
      const projectCount = await db.projects.count();
      if (projectCount === 0) {
        const existingChar = await db.characters.get(DEMO_CHARACTER.id);
        if (!existingChar) {
          await db.characters.put(DEMO_CHARACTER);
        }
        await db.projects.put(DEMO_PROJECT);
      }
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(DEMO_SEED_FLAG, '1');
      }
    }
  } catch (err) {
    console.warn('Could not seed demo project:', err);
  }
}
