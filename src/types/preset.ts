export interface ContentCategory {
  id: string;
  label: string;
  icon: string;
  color: string;
}

export interface StoryTheme {
  id: string;
  label: string;
  description: string;
}

export interface ShotTypePreset {
  id: string;
  label: string;
  abbr?: string;
  description: string;
}

export interface CameraMovementPreset {
  id: string;
  label: string;
  description: string;
  category: string;
}

export interface LightingPreset {
  id: string;
  label: string;
  description: string;
  temperature: number | null;
}

export interface StylePreset {
  id: string;
  label: string;
  promptText: string;
}

export interface MoodPreset {
  id: string;
  label: string;
  keywords: string;
}

export interface AspectRatioPreset {
  id: string;
  label: string;
  description: string;
  icon: string;
}

export interface ColorGradePreset {
  id: string;
  label: string;
  description: string;
}

export interface LensPreset {
  id: string;
  focalLength: number;
  type: string;
  look: string;
}
