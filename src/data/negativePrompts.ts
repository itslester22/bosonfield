export const NEGATIVE_PROMPT_MODULES = {
  general_quality: [
    'blurry', 'noise', 'grain', 'pixelated', 'low resolution', 'jpeg artifacts',
    'compression artifacts', 'overexposed', 'underexposed', 'out of focus'
  ],
  anatomy: [
    'extra fingers', 'extra limbs', 'deformed hands', 'deformed face',
    'mutated', 'disfigured', 'bad anatomy', 'wrong proportions',
    'extra arms', 'extra legs', 'fused fingers', 'too many fingers'
  ],
  unwanted_elements: [
    'watermark', 'signature', 'text', 'logo', 'border', 'frame',
    'username', 'copyright', 'url', 'website'
  ],
  style_issues: [
    'oversaturated', 'ugly', 'amateur', 'poorly drawn', 'bad art',
    'cartoonish', 'plastic looking', 'uncanny valley'
  ],
  photography_artifacts: [
    'lens flare', 'chromatic aberration', 'vignette', 'barrel distortion',
    'motion blur', 'double exposure'
  ],
};
