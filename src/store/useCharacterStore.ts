import { create } from 'zustand';
import { Character } from '../types/character';
import { db } from '../db/database';

interface CharacterState {
  characters: Character[];
  isLoading: boolean;
  loadCharacters: () => Promise<void>;
  addCharacter: (character: Omit<Character, 'id' | 'createdAt' | 'updatedAt' | 'promptSnippet'>) => Promise<string>;
  updateCharacter: (id: string, updates: Partial<Omit<Character, 'id' | 'createdAt' | 'updatedAt'>>) => Promise<void>;
  deleteCharacter: (id: string) => Promise<void>;
  generatePromptSnippet: (appearance: Character['appearance'], name?: string) => string;
}

export const useCharacterStore = create<CharacterState>((set, get) => ({
  characters: [],
  isLoading: false,

  loadCharacters: async () => {
    set({ isLoading: true });
    try {
      const data = await db.characters.toArray();
      set({ characters: data, isLoading: false });
    } catch (error) {
      console.error('Failed to load characters:', error);
      set({ isLoading: false });
    }
  },

  addCharacter: async (charData) => {
    const id = `char_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const now = new Date();
    
    // Auto-generate snippet
    const promptSnippet = get().generatePromptSnippet(charData.appearance, charData.name);

    const character: Character = {
      ...charData,
      id,
      promptSnippet,
      createdAt: now,
      updatedAt: now,
    };

    await db.characters.put(character);
    await get().loadCharacters();
    return id;
  },

  updateCharacter: async (id, updates) => {
    const character = get().characters.find((c) => c.id === id);
    if (!character) return;

    const now = new Date();
    const updatedAppearance = { ...character.appearance, ...updates.appearance };
    const promptSnippet =
      updates.appearance || updates.name
        ? get().generatePromptSnippet(updatedAppearance, updates.name ?? character.name)
        : character.promptSnippet;

    const updatedCharacter: Character = {
      ...character,
      ...updates,
      promptSnippet,
      updatedAt: now,
    };

    await db.characters.put(updatedCharacter);
    await get().loadCharacters();
  },

  deleteCharacter: async (id) => {
    await db.characters.delete(id);
    await get().loadCharacters();
  },

  generatePromptSnippet: (appearance, name) => {
    const parts: string[] = [];

    if (appearance.body) parts.push(appearance.body);
    if (appearance.face) parts.push(appearance.face);
    if (appearance.clothing) parts.push(appearance.clothing);
    if (appearance.accessories) parts.push(appearance.accessories);
    if (appearance.distinguishingFeatures) parts.push(appearance.distinguishingFeatures);

    if (appearance.colors && appearance.colors.length > 0) {
      parts.push(`color scheme featuring ${appearance.colors.join(', ')}`);
    }

    const body = parts.join(', ');
    if (name && body && !body.toLowerCase().includes(name.toLowerCase())) {
      return `${name}: ${body}`;
    }
    return body || name || '';
  },
}));
