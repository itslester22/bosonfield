import { LightingPreset } from '../types/preset';

export const LIGHTING_PRESETS: LightingPreset[] = [
  { id: 'rembrandt', label: 'Rembrandt', description: 'Triangle of light on shadow side of face — dramatic, thriller mood', temperature: 3500 },
  { id: 'butterfly', label: 'Butterfly / Paramount', description: 'Light from above — glamorous, emphasizes cheekbones', temperature: 4000 },
  { id: 'split', label: 'Split Lighting', description: 'Half face lit, half dark — duality, mystery', temperature: 3000 },
  { id: 'loop', label: 'Loop Lighting', description: 'Small shadow of nose on cheek — natural, flattering', temperature: 4500 },
  { id: 'broad', label: 'Broad Lighting', description: 'Lit side faces camera — open, approachable', temperature: 4000 },
  
  { id: 'golden_hour', label: 'Golden Hour', description: 'Warm, golden sunlight — nostalgic, romantic', temperature: 3000 },
  { id: 'blue_hour', label: 'Blue Hour', description: 'Cool twilight tones — melancholy, ethereal', temperature: 6500 },
  { id: 'neon', label: 'Neon / Cyberpunk', description: 'Colorful neon lighting — futuristic, energetic', temperature: null },
  { id: 'moonlight', label: 'Moonlight', description: 'Cool, silver moonlit scene — mysterious, serene', temperature: 6000 },
  { id: 'candlelight', label: 'Candlelight', description: 'Warm, flickering soft light — intimate, ancient', temperature: 2700 },
  
  { id: 'chiaroscuro', label: 'Chiaroscuro', description: 'Extreme contrast light/dark — intense, painterly', temperature: 3500 },
  { id: 'silhouette', label: 'Silhouette', description: 'Backlit, subject in shadow — mysterious, iconic', temperature: 5000 },
  { id: 'rim_light', label: 'Rim Light', description: 'Edge-lit from behind — ethereal, separating from background', temperature: 5000 },
  { id: 'volumetric', label: 'Volumetric / God Rays', description: 'Light beams through atmosphere — epic, divine', temperature: 4500 },
  { id: 'under_light', label: 'Under Lighting', description: 'Light from below — sinister, horror', temperature: 3000 },
  
  { id: 'soft_box', label: 'Soft Box', description: 'Even, diffused studio light — clean, professional', temperature: 5000 },
  { id: 'ring_light', label: 'Ring Light', description: 'Even face lighting, circular catchlights — beauty, social media', temperature: 5000 },
  { id: 'natural', label: 'Natural / Available', description: 'Whatever light exists — documentary, authentic', temperature: null },
];
