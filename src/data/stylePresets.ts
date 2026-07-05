import { StylePreset } from '../types/preset';

export const STYLE_PRESETS: StylePreset[] = [
  { id: 'cinematic', label: 'Cinematic Film', promptText: 'cinematic film still, 35mm, shallow depth of field, film grain, color graded' },
  { id: 'blockbuster', label: 'Blockbuster', promptText: 'blockbuster movie still, IMAX quality, epic scale, dramatic color grading' },
  { id: 'indie_film', label: 'Indie Film', promptText: 'indie film aesthetic, natural lighting, muted colors, intimate framing' },
  { id: 'noir', label: 'Film Noir', promptText: 'film noir style, black and white, high contrast, dramatic shadows, venetian blind lighting' },
  
  { id: 'pixar', label: 'Pixar / 3D Animation', promptText: '3D animated, Pixar-style rendering, smooth textures, expressive eyes, vibrant colors' },
  { id: 'anime', label: 'Anime', promptText: 'anime style, cel-shaded, detailed line work, vibrant colors, dynamic composition' },
  { id: 'ghibli', label: 'Studio Ghibli', promptText: 'Studio Ghibli inspired, watercolor backgrounds, soft lighting, detailed nature, whimsical' },
  { id: 'disney_2d', label: 'Classic 2D Animation', promptText: 'classic hand-drawn animation style, clean lines, painted backgrounds, expressive characters' },
  
  { id: 'photorealistic', label: 'Photorealistic', promptText: 'photorealistic, 8K, ultra detailed, natural lighting, RAW photo quality' },
  { id: 'iphone', label: 'iPhone / Smartphone', promptText: 'iPhone photo, realistic, natural, unfiltered, authentic social media aesthetic' },
  { id: 'dslr', label: 'Professional DSLR', promptText: 'professional DSLR photograph, sharp focus, beautiful bokeh, studio quality' },
  
  { id: 'comic', label: 'Comic Book', promptText: 'comic book style, bold outlines, halftone dots, dynamic angles, speech bubbles optional' },
  { id: 'watercolor', label: 'Watercolor', promptText: 'watercolor painting, soft edges, color bleeding, paper texture, artistic' },
  { id: 'oil_painting', label: 'Oil Painting', promptText: 'oil painting on canvas, visible brushstrokes, rich colors, classical art' },
  { id: 'concept_art', label: 'Concept Art', promptText: 'concept art, digital painting, matte painting, environment design, cinematic composition' },
  { id: 'retro_vhs', label: 'Retro VHS', promptText: 'VHS aesthetic, scan lines, tracking distortion, retro 80s colors, analog noise' },
  { id: 'cyberpunk', label: 'Cyberpunk', promptText: 'cyberpunk aesthetic, neon lights, rain-soaked streets, holographic elements, tech noir' },
  { id: 'fantasy_art', label: 'Fantasy Art', promptText: 'fantasy art, magical atmosphere, ethereal glow, detailed fantasy environment' },
  { id: 'horror', label: 'Horror', promptText: 'horror atmosphere, unsettling, dark shadows, eerie lighting, suspenseful composition' },
  
  { id: 'y2k', label: 'Y2K Aesthetic', promptText: 'Y2K aesthetic, chrome, iridescent, bubblegum pink, early 2000s nostalgia' },
  { id: 'vaporwave', label: 'Vaporwave', promptText: 'vaporwave aesthetic, pink and purple gradients, retro technology, greek statues, glitch' },
  { id: 'dark_academia', label: 'Dark Academia', promptText: 'dark academia aesthetic, warm tones, old books, gothic architecture, moody' },
  { id: 'cottagecore', label: 'Cottagecore', promptText: 'cottagecore aesthetic, pastoral, wildflowers, warm sunlight, cozy rustic' },
];
