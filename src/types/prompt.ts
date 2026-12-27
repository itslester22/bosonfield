export interface ImagePrompt {
  id: string;
  sceneId: string;
  characterSnippet: string;
  settingDescription: string;
  actionDescription: string;
  cameraAngle: string;
  lightingSetup: string;
  mood: string;
  artStyle: string;
  modifiers: string[];
  negativePrompt: string;

  assembledPrompt: string; // Final combined prompt
  aiEnhancedPrompt: string | null; // AI-refined version

  targetGenerator: 'gemini' | 'midjourney' | 'dalle' | 'flux' | 'general';
  usedCharacterIds?: string[];
  inputSignature?: string;
  createdAt: Date;
}

export interface VideoPrompt {
  id: string;
  sceneId: string;

  veoPrompt: string; // Optimized for Google Veo 3
  runwayPrompt: string; // Optimized for Runway Gen-3
  klingPrompt: string; // Optimized for Kling 2.x
  wanLtxPrompt?: string; // Optimized for Wan 2.2 / LTX-2.5
  generalPrompt: string; // General purpose

  motionBreakdown: {
    seconds_0_3: string;
    seconds_3_7: string;
    seconds_7_10: string;
  };

  camera: {
    type: string; // CU, MS, WS, etc.
    movement: string; // Pan, tilt, dolly, etc.
    speed: 'slow' | 'medium' | 'fast';
  };

  continuityNote: string; // How this scene transitions to next
  usedCharacterIds?: string[];
  inputSignature?: string;
  createdAt: Date;
}
