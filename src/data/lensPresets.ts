import { LensPreset } from '../types/preset';

export const LENS_PRESETS: LensPreset[] = [
  // Wide
  { id: '8mm', focalLength: 8, type: 'Fisheye', look: 'Extreme distortion, immersive, VR-like' },
  { id: '14mm', focalLength: 14, type: 'Ultra Wide', look: 'Vast landscapes, epic scale, slight distortion' },
  { id: '24mm', focalLength: 24, type: 'Wide', look: 'Environmental portraits, establishing shots' },
  { id: '28mm', focalLength: 28, type: 'Wide', look: 'Street photography, documentary feel' },
  
  // Standard
  { id: '35mm', focalLength: 35, type: 'Standard Wide', look: 'Cinema standard, natural perspective, versatile' },
  { id: '50mm', focalLength: 50, type: 'Normal', look: 'Human eye equivalent, neutral, portraiture' },
  
  // Telephoto
  { id: '85mm', focalLength: 85, type: 'Short Telephoto', look: 'Portrait king, beautiful bokeh, compression' },
  { id: '135mm', focalLength: 135, type: 'Telephoto', look: 'Strong compression, isolated subjects, dreamy' },
  { id: '200mm', focalLength: 200, type: 'Long Telephoto', look: 'Extreme compression, sports, wildlife, voyeuristic' },
  
  // Special
  { id: 'anamorphic', focalLength: 40, type: 'Anamorphic', look: 'Oval bokeh, horizontal flares, cinematic widescreen' },
  { id: 'tilt_shift', focalLength: 45, type: 'Tilt-Shift', look: 'Miniature effect, selective focus plane' },
  { id: 'macro', focalLength: 100, type: 'Macro', look: 'Extreme close-up, tiny details made huge' },
];
