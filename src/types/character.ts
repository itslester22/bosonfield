export interface CharacterVariant {
  id: string;
  name: string; // e.g., "Battle Armor", "Casual"
  description: string;
  promptSnippet: string;
}

export interface Character {
  id: string;
  name: string;
  alias: string; // e.g. "skeleton" (used for @skeleton tagging)
  description: string; // Detailed visual description
  appearance: {
    body: string;
    face: string;
    clothing: string;
    accessories: string;
    colors: string[];
    distinguishingFeatures: string;
  };
  personality: string;
  referenceImages: string[]; // Base64 or local URIs
  variants: CharacterVariant[];
  promptSnippet: string; // Auto-generated prompt-ready description
  createdAt: Date;
  updatedAt: Date;
}
