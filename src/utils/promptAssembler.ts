import { CameraConfig, LightingConfig } from '../types/cinema';
import { Character } from '../types/character';
import { Scene } from '../types/scene';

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
    parts.push(`with a ${camera.movementSpeed} ${camera.movement.replace(/_/g, ' ')}`);
  }

  if (camera.lens) {
    const { focalLength, aperture, type, brand } = camera.lens;
    parts.push(
      `shot on a ${focalLength}mm ${type || 'lens'} (${brand || 'cinema optics'}), f/${aperture || 2.8}`
    );
  }

  if (camera.sensor) {
    parts.push(`${camera.sensor} sensor aesthetic`);
  }

  return parts.length > 0 ? parts.join(', ') : '';
}

export function describeColorTemperature(kelvin: number): string {
  if (kelvin <= 3200) return `warm tungsten ${kelvin}K`;
  if (kelvin <= 4300) return `warm neutral ${kelvin}K`;
  if (kelvin <= 5500) return `balanced daylight ${kelvin}K`;
  if (kelvin <= 6800) return `cool overcast ${kelvin}K`;
  return `icy blue ${kelvin}K`;
}

export function formatLighting(lighting?: LightingConfig): string {
  if (!lighting) return '';
  const parts: string[] = [];

  if (lighting.setup && lighting.setup !== 'natural') {
    parts.push(`${lighting.setup.replace(/_/g, ' ')} lighting setup`);
  } else if (lighting.setup === 'natural') {
    parts.push('natural ambient lighting');
  }

  if (lighting.temperature) {
    parts.push(`${describeColorTemperature(lighting.temperature)} color temperature`);
  }

  if (lighting.keyLight) parts.push(`key light from ${lighting.keyLight}`);
  if (lighting.fillLight) parts.push(`fill light from ${lighting.fillLight}`);

  if (lighting.atmosphere && lighting.atmosphere.length > 0) {
    parts.push(lighting.atmosphere.join(', '));
  }

  if (lighting.colorGrade) {
    parts.push(`${lighting.colorGrade.replace(/_/g, ' ')} color graded`);
  }

  return parts.length > 0 ? parts.join(', ') : '';
}

/**
 * Resolves all @alias mentions in text against the given characters list.
 * Falls back to all assigned characters if no explicit @alias is present.
 */
export function resolveCharacterAliases(
  text: string,
  characters: Character[],
  fallbackToAll = true
): Character[] {
  if (!characters.length) return [];
  const lower = text.toLowerCase();
  const matched = characters.filter((c) => {
    if (!c.alias) return false;
    const token = `@${c.alias.toLowerCase()}`;
    return lower.includes(token);
  });

  if (matched.length > 0) return matched;
  return fallbackToAll ? characters : [];
}

export function resolveSceneCharacters(
  scene: Pick<Scene, 'characterIds' | 'description' | 'action'>,
  projectChars: Character[]
): Character[] {
  if (Array.isArray(scene.characterIds)) {
    return projectChars.filter((c) => scene.characterIds!.includes(c.id));
  }
  return resolveCharacterAliases(
    `${scene.description || ''} ${scene.action || ''}`,
    projectChars,
    true
  );
}

export function formatCharacterSnippets(characters: Character[]): string {
  if (!characters.length) return '';
  return characters
    .map((c) => c.promptSnippet || `${c.name}: ${c.description}`)
    .filter(Boolean)
    .join(' | ');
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

export function getAspectRatioFraming(aspectRatio?: string): { prefix: string; description: string } {
  const ratio = aspectRatio || '9:16';
  if (ratio === '1:1') {
    return {
      prefix: 'Square 1:1 composition',
      description: 'square framing, 1:1 aspect ratio format, balanced centered composition',
    };
  }
  const [w, h] = ratio.split(':').map(Number);
  const isVertical = Number.isFinite(w) && Number.isFinite(h) ? h > w : ratio === '9:16' || ratio === '3:4' || ratio === '4:5';
  if (isVertical) {
    return {
      prefix: `Vertical ${ratio} composition`,
      description: `vertical framing, ${ratio} aspect ratio format, portrait composition, tall mobile screen orientation`,
    };
  }
  return {
    prefix: `Landscape ${ratio} widescreen`,
    description: `horizontal framing, ${ratio} widescreen aspect ratio, landscape layout, wide cinematic composition`,
  };
}

export function assembleImagePrompt(config: PromptAssemblyConfig): string {
  const layers = [
    config.characterSnippet,
    config.setting,
    config.action,
    formatCamera(config.camera),
    formatLighting(config.lighting),
    config.stylePresetText,
    config.moodKeywords ? `${config.moodKeywords} atmosphere` : '',
    config.modifiers && config.modifiers.length > 0 ? config.modifiers.join(', ') : '',
  ].filter(Boolean);

  let basePrompt = layers.join('. ');
  if (basePrompt && !basePrompt.endsWith('.')) basePrompt += '.';

  if (config.aspectRatio) {
    const { prefix, description } = getAspectRatioFraming(config.aspectRatio);
    basePrompt = `${prefix}. ${basePrompt} Configured layout: ${description}. --ar ${config.aspectRatio}`;
  }

  return basePrompt;
}

export function computeImageInputSignature(params: {
  scene: Pick<Scene, 'description' | 'setting' | 'action' | 'camera' | 'lighting'>;
  charIds: string[];
  styleId: string;
  moodId: string;
  modifiers: string[];
  aspectRatio: string;
}): string {
  const { scene, charIds, styleId, moodId, modifiers, aspectRatio } = params;
  return JSON.stringify({
    charIds: [...charIds].sort(),
    description: scene.description?.trim() || '',
    setting: scene.setting?.trim() || '',
    action: scene.action?.trim() || '',
    styleId,
    moodId,
    modifiers: [...modifiers].sort(),
    shotType: scene.camera.shotType,
    angle: scene.camera.angle,
    focalLength: scene.camera.lens?.focalLength ?? 35,
    lightSetup: scene.lighting.setup,
    lightTemp: scene.lighting.temperature ?? 5000,
    aspectRatio: aspectRatio || '9:16',
  });
}
