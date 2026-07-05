import { CameraConfig, LightingConfig } from '../types/cinema';

export function formatCamera(camera?: CameraConfig): string {
  if (!camera) return '';
  const parts: string[] = [];
  
  const shotMap: Record<string, string> = {
    ECU: 'extreme close-up shot',
    CU: 'close-up shot',
    MCU: 'medium close-up shot',
    MS: 'medium shot',
    MLS: 'medium long shot',
    LS: 'long shot',
    ELS: 'extreme long shot',
    OTS: 'over-the-shoulder shot',
    POV: 'point-of-view shot',
    aerial: 'aerial view drone shot',
    low_angle: 'low-angle shot',
    high_angle: 'high-angle shot',
    dutch: 'dutch tilt shot',
  };

  const angleMap: Record<string, string> = {
    eye_level: 'eye-level perspective',
    low: 'looking up from low angle',
    high: 'looking down from high angle',
    birds_eye: "bird's-eye overhead view",
    worms_eye: "worm's-eye ground level view",
    dutch: 'tilted dutch angle frame',
    overhead: 'overhead camera perspective',
    ground_level: 'ground-level camera perspective',
  };

  const shotText = shotMap[camera.shotType] || camera.shotType;
  const angleText = angleMap[camera.angle] || camera.angle;
  
  if (shotText) parts.push(shotText);
  if (angleText) parts.push(angleText);
  
  if (camera.movement && camera.movement !== 'static') {
    parts.push(`with a ${camera.movementSpeed} ${camera.movement.replace('_', ' ')}`);
  }
  
  if (camera.lens) {
    const { focalLength, aperture, type, brand } = camera.lens;
    parts.push(`shot on a ${focalLength}mm ${type || 'lens'} (${brand || 'cinema optics'}), f/${aperture || 2.8}`);
  }
  
  if (camera.sensor) {
    parts.push(`${camera.sensor} sensor aesthetic`);
  }

  return parts.length > 0 ? parts.join(', ') : '';
}

export function formatLighting(lighting?: LightingConfig): string {
  if (!lighting) return '';
  const parts: string[] = [];
  
  if (lighting.setup && lighting.setup !== 'natural') {
    parts.push(`${lighting.setup.replace('_', ' ')} lighting setup`);
  } else if (lighting.setup === 'natural') {
    parts.push('natural ambient lighting');
  }
  
  if (lighting.temperature) {
    parts.push(`warm ${lighting.temperature}K color temperature`);
  }
  
  if (lighting.keyLight) parts.push(`key light from ${lighting.keyLight}`);
  if (lighting.fillLight) parts.push(`fill light from ${lighting.fillLight}`);
  
  if (lighting.atmosphere && lighting.atmosphere.length > 0) {
    parts.push(lighting.atmosphere.join(', '));
  }
  
  if (lighting.colorGrade) {
    parts.push(`${lighting.colorGrade.replace('_', ' ')} color graded`);
  }
  
  return parts.length > 0 ? parts.join(', ') : '';
}

export interface PromptAssemblyConfig {
  characterSnippet?: string;
  setting?: string;
  action?: string;
  camera?: CameraConfig;
  lighting?: LightingConfig;
  stylePresetText?: string;
  moodKeywords?: string;
  modifiers?: string[];
  aspectRatio?: string;
}

export function assembleImagePrompt(config: PromptAssemblyConfig): string {
  const layers = [
    config.characterSnippet,                      // Layer 1
    config.setting,                               // Layer 2
    config.action,                                // Layer 3
    formatCamera(config.camera),                  // Layer 4
    formatLighting(config.lighting),              // Layer 5
    config.stylePresetText,                       // Layer 6
    config.moodKeywords ? `${config.moodKeywords} atmosphere` : '', // Layer 7
    config.modifiers && config.modifiers.length > 0 ? config.modifiers.join(', ') : '', // Layer 8
  ].filter(Boolean);
  
  let basePrompt = layers.join('. ') + '.';
  
  if (config.aspectRatio) {
    const isVertical = config.aspectRatio === '9:16' || config.aspectRatio === '3:4' || config.aspectRatio === '4:5';
    const aspectDescription = isVertical
      ? `vertical framing, ${config.aspectRatio} aspect ratio format, portrait composition, tall mobile screen orientation`
      : `horizontal framing, ${config.aspectRatio} widescreen aspect ratio, landscape layout, wide theater composition`;
    
    basePrompt = `${isVertical ? 'Vertical 9:16 composition' : 'Landscape 16:9 widescreen'}. ${basePrompt} Configured layout: ${aspectDescription}.`;
  }
  
  return basePrompt;
}
