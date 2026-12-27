import { Platform } from './settings';
import { Scene } from './scene';

export interface Idea {
  title: string;
  concept: string;
  hookLine: string;
  hookScore: number;
  targetEmotion: string;
  scenes_preview: string[];
}

export interface ProjectPromptSettings {
  styleId?: string;
  moodId?: string;
  selectedModifiers?: string[];
  activeNegModules?: string[];
  targetGenerator?: 'gemini' | 'midjourney' | 'dalle' | 'flux' | 'general';
}

export interface Project {
  id: string;
  name: string;
  description: string;
  category: string;
  theme: string;
  tone: { serious: number; dark: number }; // 0-100 sliders
  platform: Platform;
  aspectRatio?: string;
  characterIds: string[];
  idea: Idea | null;
  scenes: Scene[];
  status: 'draft' | 'in_progress' | 'completed' | 'archived';
  promptSettings?: ProjectPromptSettings;
  isDemo?: boolean;
  createdAt: Date;
  updatedAt: Date;
  tags: string[];
}
