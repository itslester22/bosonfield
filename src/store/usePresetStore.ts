import { create } from 'zustand';
import { ContentCategory, StoryTheme, ShotTypePreset, CameraMovementPreset, LightingPreset, StylePreset, MoodPreset, AspectRatioPreset, ColorGradePreset, LensPreset } from '../types/preset';
import { CATEGORIES } from '../data/categories';
import { THEMES } from '../data/themes';
import { SHOT_TYPES, CAMERA_MOVEMENTS } from '../data/cameraPresets';
import { LIGHTING_PRESETS } from '../data/lightingPresets';
import { STYLE_PRESETS } from '../data/stylePresets';
import { MOODS } from '../data/moods';
import { NEGATIVE_PROMPT_MODULES } from '../data/negativePrompts';
import { ASPECT_RATIOS } from '../data/aspectRatios';
import { COLOR_GRADES } from '../data/colorGrades';
import { LENS_PRESETS } from '../data/lensPresets';
import { db } from '../db/database';

interface PresetState {
  // Built-in
  categories: ContentCategory[];
  themes: StoryTheme[];
  shotTypes: ShotTypePreset[];
  cameraMovements: CameraMovementPreset[];
  lightingPresets: LightingPreset[];
  stylePresets: StylePreset[];
  moods: MoodPreset[];
  negativePromptModules: typeof NEGATIVE_PROMPT_MODULES;
  aspectRatios: AspectRatioPreset[];
  colorGrades: ColorGradePreset[];
  lensPresets: LensPreset[];

  // Custom (from Database)
  customCategories: ContentCategory[];
  customModifiers: string[]; // Custom modifiers array

  // Loading & Sync
  loadCustomPresets: () => Promise<void>;
  addCustomCategory: (category: Omit<ContentCategory, 'id'>) => Promise<void>;
  deleteCustomCategory: (id: string) => Promise<void>;
  addCustomModifier: (modifier: string) => Promise<void>;
  deleteCustomModifier: (modifier: string) => Promise<void>;
  resetToDefaults: () => Promise<void>;
}

export const usePresetStore = create<PresetState>((set, get) => ({
  categories: CATEGORIES,
  themes: THEMES,
  shotTypes: SHOT_TYPES,
  cameraMovements: CAMERA_MOVEMENTS,
  lightingPresets: LIGHTING_PRESETS,
  stylePresets: STYLE_PRESETS,
  moods: MOODS,
  negativePromptModules: NEGATIVE_PROMPT_MODULES,
  aspectRatios: ASPECT_RATIOS,
  colorGrades: COLOR_GRADES,
  lensPresets: LENS_PRESETS,
  
  customCategories: [],
  customModifiers: [],

  loadCustomPresets: async () => {
    try {
      const catsData = await db.settings.get('custom_categories');
      const modsData = await db.settings.get('custom_modifiers');
      
      set({
        customCategories: catsData ? catsData.value : [],
        customModifiers: modsData ? modsData.value : [],
      });
    } catch (error) {
      console.error('Failed to load custom presets:', error);
    }
  },

  addCustomCategory: async (category) => {
    const newCat: ContentCategory = {
      ...category,
      id: `custom_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    };
    const nextCats = [...get().customCategories, newCat];
    set({ customCategories: nextCats });
    await db.settings.put({ key: 'custom_categories', value: nextCats });
  },

  deleteCustomCategory: async (id) => {
    const nextCats = get().customCategories.filter((c) => c.id !== id);
    set({ customCategories: nextCats });
    await db.settings.put({ key: 'custom_categories', value: nextCats });
  },

  addCustomModifier: async (modifier) => {
    const modClean = modifier.trim();
    if (!modClean) return;
    if (get().customModifiers.includes(modClean)) return;
    
    const nextMods = [...get().customModifiers, modClean];
    set({ customModifiers: nextMods });
    await db.settings.put({ key: 'custom_modifiers', value: nextMods });
  },

  deleteCustomModifier: async (modifier) => {
    const nextMods = get().customModifiers.filter((m) => m !== modifier);
    set({ customModifiers: nextMods });
    await db.settings.put({ key: 'custom_modifiers', value: nextMods });
  },

  resetToDefaults: async () => {
    set({ customCategories: [], customModifiers: [] });
    await db.settings.delete('custom_categories');
    await db.settings.delete('custom_modifiers');
  },
}));
