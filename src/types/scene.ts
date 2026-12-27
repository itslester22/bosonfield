import { CameraConfig, LightingConfig } from './cinema';
import { ImagePrompt, VideoPrompt } from './prompt';
import { SceneScript } from './script';

export type StoryBeat = 'hook' | 'setup' | 'rising_action' | 'climax' | 'resolution' | 'ending';

export interface Scene {
  id: string;
  projectId: string;
  sceneNumber: number; // 1-based
  title: string;
  storyBeat: StoryBeat | string;
  description: string;
  setting: string;
  action: string;
  mood: string;
  duration: number; // seconds (default: 10)
  characterIds?: string[]; // Optional per-scene cast override (undefined = auto from @alias/project cast)

  // Generated content
  imagePrompt: ImagePrompt | null;
  videoPrompt: VideoPrompt | null;
  script: SceneScript | null;

  // Cinema controls
  camera: CameraConfig;
  lighting: LightingConfig;

  // User uploads
  generatedImageUrl: string | null; // Uploaded after external generation (base64 or local URI)
  notes: string;
}
