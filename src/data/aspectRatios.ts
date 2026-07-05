import { AspectRatioPreset } from '../types/preset';

export const ASPECT_RATIOS: AspectRatioPreset[] = [
  { id: '9:16', label: '9:16 (Vertical)', description: 'TikTok, YouTube Shorts, Reels', icon: '📱' },
  { id: '16:9', label: '16:9 (Landscape)', description: 'YouTube, TV, Cinema', icon: '🖥️' },
  { id: '1:1', label: '1:1 (Square)', description: 'Instagram, thumbnails', icon: '⬜' },
  { id: '4:3', label: '4:3 (Classic)', description: 'Classic TV, presentations', icon: '📺' },
  { id: '3:4', label: '3:4 (Portrait)', description: 'Portrait photography', icon: '🖼️' },
  { id: '21:9', label: '21:9 (Ultra-Wide)', description: 'Cinematic widescreen', icon: '🎬' },
  { id: '4:5', label: '4:5 (Instagram)', description: 'Instagram portrait post', icon: '📸' },
];
