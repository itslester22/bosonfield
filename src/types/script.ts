export type NarrationStyle = 'dramatic' | 'casual' | 'energetic' | 'whispery' | 
                              'authoritative' | 'playful' | 'suspenseful' | 'inspirational';

export interface SceneScript {
  id: string;
  sceneId: string;
  narration: string;
  wordCount: number;
  estimatedDuration: number; // seconds
  visualAction: string;
  soundEffects: string[];
  musicMood: string;
  pacing: string;
  transition: string;
  emotionLevel: number; // 1-10
  narrationStyle: NarrationStyle;
  customDirection?: string; // Optional user brief guiding what the VO should say
  createdAt: Date;
}
