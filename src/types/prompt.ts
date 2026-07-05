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
  createdAt: Date;
}

export interface VideoPrompt {
  id: string;
  sceneId: string;
  
  veoPrompt: string; // Optimized for Google Veo
  runwayPrompt: string; // Optimized for Runway Gen-3
  klingPrompt: string; // Optimized for Kling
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
  createdAt: Date;
}
