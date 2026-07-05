import { ApiProvider } from '../types/settings';
import { Idea } from '../types/project';
import { Scene } from '../types/scene';
import { ImagePrompt, VideoPrompt } from '../types/prompt';
import { SceneScript, NarrationStyle } from '../types/script';
import { Character } from '../types/character';
import { useSettingsStore } from '../store/useSettingsStore';

// System prompts imports
import { CHARACTER_DESIGNER_SYSTEM } from './prompts/characterDesigner';
import { IDEA_GENERATOR_SYSTEM } from './prompts/ideaGenerator';
import { SCENE_BREAKER_SYSTEM } from './prompts/sceneBreaker';
import { IMAGE_PROMPTER_SYSTEM } from './prompts/imagePrompter';
import { VIDEO_PROMPTER_SYSTEM } from './prompts/videoPrompter';
import { SCRIPT_WRITER_SYSTEM } from './prompts/scriptWriter';
import { PROMPT_ENHANCER_SYSTEM } from './prompts/promptEnhancer';

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string | any;
}

// Utility to extract JSON from AI response (dealing with potential markdown wrapping)
// Also handles truncated JSON by attempting partial recovery.
function extractJSON(text: string): any {
  let cleaned = text.trim();
  
  // Remove markdown code blocks if present
  if (cleaned.startsWith('```')) {
    const endBlockIndex = cleaned.lastIndexOf('```');
    const firstLineEnd = cleaned.indexOf('\n');
    if (firstLineEnd !== -1 && endBlockIndex !== -1) {
      cleaned = cleaned.substring(firstLineEnd + 1, endBlockIndex).trim();
    }
  }
  
  // Locate the outermost JSON object/array
  const startBrace = cleaned.indexOf('{');
  const startBracket = cleaned.indexOf('[');
  const start = startBrace !== -1 && (startBracket === -1 || startBrace < startBracket)
    ? startBrace
    : startBracket;

  if (start !== -1) {
    // Try largest possible slice first, then progressively shrink if JSON is truncated
    const endBrace = cleaned.lastIndexOf('}');
    const endBracket = cleaned.lastIndexOf(']');
    const end = Math.max(endBrace, endBracket);
    if (end > start) {
      cleaned = cleaned.substring(start, end + 1);
    }
  }
  
  // First attempt — clean slice
  try {
    return JSON.parse(cleaned);
  } catch {
    // Second attempt — truncated JSON recovery:
    // Walk backwards from end, trying to close any unclosed brackets/braces
    const openers: string[] = [];
    let inString = false;
    let escape = false;
    for (const ch of cleaned) {
      if (escape) { escape = false; continue; }
      if (ch === '\\' && inString) { escape = true; continue; }
      if (ch === '"') { inString = !inString; continue; }
      if (inString) continue;
      if (ch === '{' || ch === '[') openers.push(ch);
      else if (ch === '}' || ch === ']') openers.pop();
    }
    // Close any still-open brackets
    let repaired = cleaned;
    // Trim trailing incomplete string
    const lastQuote = repaired.lastIndexOf('"');
    const lastComma = repaired.lastIndexOf(',');
    if (lastComma > lastQuote) repaired = repaired.slice(0, lastComma);
    for (let i = openers.length - 1; i >= 0; i--) {
      repaired += openers[i] === '{' ? '}' : ']';
    }
    try {
      return JSON.parse(repaired);
    } catch (err) {
      console.error('Failed to parse JSON from AI response:', cleaned, err);
      throw new Error(
        'AI response was not in a valid JSON format. ' +
        'The response may have been cut short — try increasing Max Response Tokens in Settings.'
      );
    }
  }
}

export function getProxyUrl(baseUrl: string): string {
  const isDev = import.meta.env.DEV;
  if (!isDev) {
    return `${baseUrl}/chat/completions`;
  }
  
  const cleanUrl = baseUrl.trim();
  const match = cleanUrl.match(/^(https?):\/\/([^\/]+)(.*)$/);
  if (match) {
    const protocol = match[1];
    const host = match[2];
    const rest = match[3];
    return `/api/proxy/${protocol}/${host}${rest}/chat/completions`;
  }
  
  return `${baseUrl}/chat/completions`;
}

export class AIClient {
  private getProvider(): ApiProvider {
    return useSettingsStore.getState().getActiveProvider();
  }

  private getHeaders(provider: ApiProvider): Record<string, string> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    
    if (provider.apiKey) {
      headers['Authorization'] = `Bearer ${provider.apiKey}`;
    }
    
    return headers;
  }

  async chat(messages: ChatMessage[], temperature?: number, maxTokensOverride?: number): Promise<string> {
    const provider = this.getProvider();
    
    const body = {
      model: provider.model,
      messages,
      temperature: temperature ?? provider.temperature,
      max_tokens: maxTokensOverride ?? provider.maxTokens,
      stream: false,
    };

    const url = getProxyUrl(provider.baseUrl);
    const response = await fetch(url, {
      method: 'POST',
      headers: this.getHeaders(provider),
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`AI API request failed: HTTP ${response.status} - ${errorText || 'Unknown error'}`);
    }

    // Read raw text — some providers (9Router, etc.) always stream even when stream:false
    const rawText = await response.text();

    // ── Strategy 1: Try plain JSON object ──────────────────────────────────────
    let parsedJson: any = null;
    let jsonParseError = false;
    try {
      parsedJson = JSON.parse(rawText);
    } catch {
      jsonParseError = true;
    }

    if (!jsonParseError && parsedJson !== null) {
      // Valid JSON — extract content from OpenAI-compatible structure
      const content: string =
        parsedJson.choices?.[0]?.message?.content ??
        parsedJson.choices?.[0]?.text ??
        '';
      if (content) return content;
      // JSON was valid but content was empty — surface a clear error
      const finishReason = parsedJson.choices?.[0]?.finish_reason ?? 'unknown';
      throw new Error(
        `AI returned an empty response (finish_reason: "${finishReason}"). ` +
        `Try increasing Max Response Tokens in Settings or simplifying the prompt.`
      );
    }

    // ── Strategy 2: SSE stream lines (data: {...}) ────────────────────────────
    let fullText = '';
    const lines = rawText.split('\n');
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed === 'data: [DONE]') continue;
      if (trimmed.startsWith('data: ')) {
        try {
          const parsed = JSON.parse(trimmed.substring(6));
          const chunk =
            parsed.choices?.[0]?.delta?.content ||
            parsed.choices?.[0]?.message?.content ||
            '';
          fullText += chunk;
        } catch {
          // skip unparseable SSE chunk
        }
      }
    }
    if (fullText) return fullText;

    throw new Error(`Unexpected response format from AI API: ${rawText.slice(0, 200)}`);
  }

  async chatStream(
    messages: ChatMessage[],
    onChunk: (text: string) => void,
    temperature?: number
  ): Promise<string> {
    const provider = this.getProvider();
    
    const body = {
      model: provider.model,
      messages,
      temperature: temperature ?? provider.temperature,
      max_tokens: provider.maxTokens,
      stream: true,
    };

    const url = getProxyUrl(provider.baseUrl);
    const response = await fetch(url, {
      method: 'POST',
      headers: this.getHeaders(provider),
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`AI API streaming request failed: HTTP ${response.status} - ${errorText}`);
    }

    const reader = response.body?.getReader();
    if (!reader) {
      throw new Error('Response body is not readable for streaming');
    }

    const decoder = new TextDecoder('utf-8');
    let fullText = '';
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      
      // Keep the last partial line in the buffer
      buffer = lines.pop() || '';

      for (const line of lines) {
        const cleanLine = line.trim();
        if (!cleanLine) continue;
        if (cleanLine === 'data: [DONE]') continue;

        if (cleanLine.startsWith('data: ')) {
          try {
            const jsonStr = cleanLine.substring(6);
            const parsed = JSON.parse(jsonStr);
            const contentChunk = parsed.choices?.[0]?.delta?.content || '';
            if (contentChunk) {
              fullText += contentChunk;
              onChunk(contentChunk);
            }
          } catch (e) {
            // Ignore parse errors on incomplete stream lines
          }
        }
      }
    }

    return fullText;
  }

  // Generate video ideas pipeline
  async generateIdeas(input: {
    category: string;
    theme: string;
    tone: { serious: number; dark: number };
    platform: string;
    audience?: string;
    characterDescription?: string;
    trendKeywords?: string;
  }): Promise<Idea[]> {
    const promptMessage = `
Generate video ideas based on the following creative parameters:
- Category: ${input.category}
- Story Theme: ${input.theme}
- Tone Sliders: Serious: ${input.tone.serious}%, Dark: ${input.tone.dark}%
- Target Platform: ${input.platform}
- Target Audience: ${input.audience || 'General public'}
${input.characterDescription ? `- Character Concept: ${input.characterDescription}` : ''}
${input.trendKeywords ? `- Trend Keywords/Hashtags: ${input.trendKeywords}` : ''}

Provide 3 diverse ideas following the specified format.
`;

    const responseText = await this.chat(
      [
        { role: 'system', content: IDEA_GENERATOR_SYSTEM },
        { role: 'user', content: promptMessage },
      ],
      undefined,
      16384
    );

    const result = extractJSON(responseText);
    return result.ideas || [];
  }

  // Build a user message content that optionally includes a character reference image and/or generated scene image
  private buildUserContent(text: string, characterImages?: string[], sceneImage?: string): string | any[] {
    const hasCharImages = !!characterImages && characterImages.length > 0;
    const hasSceneImage = !!sceneImage;

    if (!hasCharImages && !hasSceneImage) return text;

    const contentParts: any[] = [
      {
        type: 'text',
        text: text,
      }
    ];

    if (hasSceneImage) {
      const mimeType = sceneImage.match(/data:([^;]+);/)?.[1] || 'image/jpeg';
      const cleanBase64 = sceneImage.includes(',') ? sceneImage.split(',')[1] : sceneImage;
      contentParts[0].text += `\n\n[A generated STILL scene image is attached below. Use it to coordinate motion and narration prompts to perfectly match this visual context.]`;
      contentParts.push({
        type: 'image_url',
        image_url: { url: `data:${mimeType};base64,${cleanBase64}` },
      });
    }

    if (hasCharImages) {
      const firstImage = characterImages[0];
      const mimeType = firstImage.match(/data:([^;]+);/)?.[1] || 'image/jpeg';
      const cleanBase64 = firstImage.includes(',') ? firstImage.split(',')[1] : firstImage;
      contentParts[0].text += `\n\n[A reference image of the character is attached below. Use it to maintain visual consistency in all scene descriptions and prompts.]`;
      contentParts.push({
        type: 'image_url',
        image_url: { url: `data:${mimeType};base64,${cleanBase64}` },
      });
    }

    return contentParts;
  }

  // Generate storyboard scenes from an idea
  async generateStoryboard(
    idea: Idea,
    characterSnippet?: string,
    characterImages?: string[]
  ): Promise<Partial<Scene>[]> {
    const promptText = `
Generate a 6-scene storyboard breakdown based on this video concept:
Title: ${idea.title}
Concept: ${idea.concept}
Hook line: ${idea.hookLine}
Target Emotion: ${idea.targetEmotion}
Scenes preview: ${idea.scenes_preview.join(' -> ')}

${characterSnippet ? `Character description: ${characterSnippet}` : ''}

Return exactly 6 scenes matching the Hook -> Setup -> Rising Action -> Climax -> Resolution -> Ending arc.
`;

    const userContent = this.buildUserContent(promptText, characterImages);

    const responseText = await this.chat(
      [
        { role: 'system', content: SCENE_BREAKER_SYSTEM },
        { role: 'user', content: userContent },
      ],
      undefined,
      16384
    );

    const result = extractJSON(responseText);
    return result.scenes || [];
  }

  // Generate visual image prompt for a scene
  async generateImagePrompt(params: {
    sceneNumber: number;
    sceneBeat: string;
    sceneDescription: string;
    setting: string;
    action: string;
    mood: string;
    cameraConfig: string;
    lightingConfig: string;
    stylePreset: string;
    characterSnippet?: string;
    characterImages?: string[];  // base64 reference images
    customModifiers?: string[];
    negativePrompt?: string;
    aspectRatio?: string;
    previousScenePrompt?: string; // Prompt text of the previous scene to maintain continuity
  }): Promise<Omit<ImagePrompt, 'id' | 'sceneId' | 'createdAt'>> {
    const promptText = `
Generate a master image prompt for Scene ${params.sceneNumber} (${params.sceneBeat}):
Description: ${params.sceneDescription}
Setting: ${params.setting}
Action: ${params.action}
Atmosphere Mood: ${params.mood}
Camera details: ${params.cameraConfig}
Lighting details: ${params.lightingConfig}
Style Preset details: ${params.stylePreset}
${params.aspectRatio ? `Aspect Ratio Target: ${params.aspectRatio}. CRITICAL: The entire assembled prompt MUST reflect ${params.aspectRatio} framing. Start assembledPrompt with the orientation tag.` : ''}
${params.characterSnippet ? `Character description (text): ${params.characterSnippet}` : ''}
${params.characterImages && params.characterImages.length > 0 ? `[Character reference image attached — prioritize the visual details from the image over the text description for accuracy]` : ''}
${params.previousScenePrompt ? `[PREVIOUS SCENE PROMPT FOR CONTINUITY]: "${params.previousScenePrompt}"\nCarry over clothes, items, and style tags verbatim from this previous prompt unless explicitly changed.` : ''}
${params.customModifiers && params.customModifiers.length > 0 ? `Custom Modifiers: ${params.customModifiers.join(', ')}` : ''}
${params.negativePrompt ? `Exclude: ${params.negativePrompt}` : ''}
`;

    const userContent = this.buildUserContent(promptText, params.characterImages);

    const responseText = await this.chat([
      { role: 'system', content: IMAGE_PROMPTER_SYSTEM },
      { role: 'user', content: userContent }
    ]);

    const result = extractJSON(responseText);
    return {
      characterSnippet: result.characterSnippet || params.characterSnippet || '',
      settingDescription: result.settingDescription || params.setting || '',
      actionDescription: result.actionDescription || params.action || '',
      cameraAngle: result.cameraAngle || params.cameraConfig || '',
      lightingSetup: result.lightingSetup || params.lightingConfig || '',
      mood: result.mood || params.mood || '',
      artStyle: result.artStyle || params.stylePreset || '',
      modifiers: result.modifiers || params.customModifiers || [],
      negativePrompt: result.negativePrompt || params.negativePrompt || '',
      assembledPrompt: result.assembledPrompt || '',
      aiEnhancedPrompt: null,
      targetGenerator: 'general',
    };
  }

  // Generate video prompt for a scene
  async generateVideoPrompt(params: {
    sceneNumber: number;
    sceneDescription: string;
    setting: string;
    action: string;
    cameraConfig: string;
    lightingConfig: string;
    characterSnippet?: string;
    characterImages?: string[];  // base64 reference images
    sceneImage?: string;         // base64 generated scene image
    continuityNote?: string;
    aspectRatio?: string;
  }): Promise<Omit<VideoPrompt, 'id' | 'sceneId' | 'createdAt'>> {
    const promptText = `
Write video generation prompts for Scene ${params.sceneNumber}:
Description: ${params.sceneDescription}
Setting: ${params.setting}
Action taking place: ${params.action}
Camera Config: ${params.cameraConfig}
Lighting setup: ${params.lightingConfig}
${params.aspectRatio ? `Aspect Ratio Target: ${params.aspectRatio}. CRITICAL: ALL prompt variants (veoPrompt, runwayPrompt, klingPrompt, generalPrompt) MUST start with the aspect ratio framing tag matching ${params.aspectRatio}.` : ''}
${params.characterSnippet ? `Character description (text): ${params.characterSnippet}` : ''}
${params.characterImages && params.characterImages.length > 0 ? `[Character reference image attached — use it for visual accuracy]` : ''}
${params.sceneImage ? `[Generated STILL scene image attached — write motion prompts that animate this starting image frame accurately]` : ''}
${params.continuityNote ? `Continuity from previous scene: ${params.continuityNote}` : ''}
`;

    const userContent = this.buildUserContent(promptText, params.characterImages, params.sceneImage);

    const responseText = await this.chat([
      { role: 'system', content: VIDEO_PROMPTER_SYSTEM },
      { role: 'user', content: userContent }
    ]);

    const result = extractJSON(responseText);
    return {
      veoPrompt: result.veoPrompt || '',
      runwayPrompt: result.runwayPrompt || '',
      klingPrompt: result.klingPrompt || '',
      generalPrompt: result.generalPrompt || '',
      motionBreakdown: result.motionBreakdown || { seconds_0_3: '', seconds_3_7: '', seconds_7_10: '' },
      camera: result.camera || { type: 'MS', movement: 'static', speed: 'medium' },
      continuityNote: result.continuityNote || '',
    };
  }

  // Generate narration script and sound effects for a scene
  async generateScript(params: {
    sceneNumber: number;
    sceneDescription: string;
    action: string;
    narrationStyle: NarrationStyle;
    characterSnippet?: string;
    characterImages?: string[];  // base64 reference images
    sceneImage?: string;         // base64 generated scene image
  }): Promise<Omit<SceneScript, 'id' | 'sceneId' | 'createdAt'>> {
    const promptMessage = `
Write a 10-second narration script for Scene ${params.sceneNumber} in style "${params.narrationStyle}":
Description: ${params.sceneDescription}
Visual Action: ${params.action}
${params.characterSnippet ? `Character details: ${params.characterSnippet}` : ''}
${params.sceneImage ? `[Generated STILL scene image attached — make sure the tone and narration timing match this exact visual context]` : ''}

Ensure narration is strictly 25 words or less!
`;

    const userContent = this.buildUserContent(promptMessage, params.characterImages, params.sceneImage);

    const responseText = await this.chat([
      { role: 'system', content: SCRIPT_WRITER_SYSTEM },
      { role: 'user', content: userContent }
    ]);

    const result = extractJSON(responseText);
    return {
      narration: result.narration || '',
      wordCount: result.wordCount || (result.narration?.split(/\s+/).length || 0),
      estimatedDuration: result.estimatedDuration || ((result.narration?.split(/\s+/).length || 0) * 0.4),
      visualAction: result.visualAction || params.action,
      soundEffects: result.soundEffects || [],
      musicMood: result.musicMood || '',
      pacing: result.pacing || '',
      transition: result.transition || '',
      emotionLevel: result.emotionLevel || 5,
      narrationStyle: result.narrationStyle || params.narrationStyle,
    };
  }

  // Refine and enhance a prompt text
  async enhancePromptText(rawPrompt: string): Promise<string> {
    const promptMessage = `Enhance this prompt: "${rawPrompt}"`;
    const responseText = await this.chat([
      { role: 'system', content: PROMPT_ENHANCER_SYSTEM },
      { role: 'user', content: promptMessage }
    ]);

    const result = extractJSON(responseText);
    return result.enhancedPrompt || rawPrompt;
  }

  // Character generator from text
  async generateCharacter(rawInput: string): Promise<Omit<Character, 'id' | 'createdAt' | 'updatedAt' | 'variants' | 'referenceImages' | 'promptSnippet'>> {
    const promptMessage = `Analyze this description and structure a character sheet profile: "${rawInput}"`;
    const responseText = await this.chat([
      { role: 'system', content: CHARACTER_DESIGNER_SYSTEM },
      { role: 'user', content: promptMessage }
    ]);

    return extractJSON(responseText);
  }

  // Decompile an existing script to a visual concept/idea
  async decompileScriptToIdea(params: {
    scriptText: string;
    modifyInstruction?: string;
  }): Promise<Idea[]> {
    const promptMessage = `
Analyze the following video script:
---
${params.scriptText}
---

${params.modifyInstruction ? `The user wants to modify or style the idea with these instructions: "${params.modifyInstruction}"` : ''}

Decompile this script into a structured visual concept. Create a catchy title, summarize the core concept, extract the opening hook line, rate the hook strength (1-10), define the target emotion, and provide a 6-scene sequential preview summarizing how this script flows visually.

Always output your response in this exact JSON format (do not include markdown wrapping or extra text, just raw JSON):
{
  "ideas": [
    {
      "title": "Catchy Title",
      "concept": "Decompiled core concept description",
      "hookLine": "Opening hook line",
      "hookScore": 8,
      "targetEmotion": "Target emotion",
      "scenes_preview": [
        "Scene 1 preview",
        "Scene 2 preview",
        "Scene 3 preview",
        "Scene 4 preview",
        "Scene 5 preview",
        "Scene 6 preview"
      ]
    }
  ]
}
`;

    const responseText = await this.chat(
      [
        { role: 'system', content: 'You are a senior creative director and script analyst. Your job is to extract high-retention visual concept ideas from scripts.' },
        { role: 'user', content: promptMessage }
      ],
      undefined,
      16384
    );

    const result = extractJSON(responseText);
    return result.ideas || [];
  }

  // Decompile and compress/map a script directly into a 6-scene storyboard
  async decompileScriptToStoryboard(params: {
    scriptText: string;
    characterSnippet?: string;
  }): Promise<Partial<Scene>[]> {
    const promptMessage = `
Analyze the following video script:
---
${params.scriptText}
---

${params.characterSnippet ? `Incorporate this character reference: ${params.characterSnippet}` : ''}

Decompile and compress or map this script directly into exactly 6 cinematic storyboard scenes.
Each scene must map directly to a specific beat of the classic story arc:
1. Hook (Scene 1)
2. Setup (Scene 2)
3. Rising Action (Scene 3)
4. Climax (Scene 4)
5. Resolution (Scene 5)
6. Ending / Call to Action (Scene 6)

Always output your response in this exact JSON format (do not include markdown wrapping or extra text, just raw JSON):
{
  "scenes": [
    {
      "sceneNumber": 1,
      "title": "Scene Title",
      "storyBeat": "hook", // 'hook', 'setup', 'rising_action', 'climax', 'resolution', 'ending'
      "description": "Short overall description of what happens in this part of the script",
      "setting": "Specific environment, background, location details derived from the script",
      "action": "Detailed action character performs or event that transpires in this scene",
      "mood": "Atmospheric mood keywords",
      "camera": {
        "shotType": "CU", // ECU, CU, MCU, MS, MLS, LS, ELS, OTS, POV, aerial, low_angle, high_angle, dutch
        "angle": "eye_level", // eye_level, low, high, birds_eye, worms_eye, dutch, overhead, ground_level
        "movement": "static", // static, pan_left, pan_right, tilt_up, etc.
        "movementSpeed": "medium"
      },
      "lighting": {
        "setup": "natural", // natural, golden_hour, blue_hour, neon, etc.
        "temperature": 5000,
        "mood": "atmospheric mood keywords"
      }
    }
  ]
}
`;

    const responseText = await this.chat(
      [
        { role: 'system', content: 'You are a cinematic director and script analyst. Your job is to partition and map script transcripts directly into 6 logical visual storyboard scenes.' },
        { role: 'user', content: promptMessage }
      ],
      undefined,
      16384
    );

    const result = extractJSON(responseText);
    return result.scenes || [];
  }

  // Analyze a character reference image and extract visual attributes
  async analyzeCharacterImage(imageBase64: string): Promise<any> {
    // Strip data URL prefix if present
    const cleanBase64 = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;
    const mimeType = imageBase64.match(/data:([^;]+);/)?.[1] || 'image/jpeg';

    const promptMessage = [
      {
        type: 'text',
        text: 'Analyze this character reference image. Extract and structure their visual attributes into the requested JSON format. Ensure details are highly descriptive to help text-to-image models reproduce this character accurately.',
      },
      {
        type: 'image_url',
        image_url: {
          url: `data:${mimeType};base64,${cleanBase64}`,
        },
      },
    ];

    const systemPrompt = `
You are a professional character concept designer and visual inspector.
Analyze the provided character image and return a JSON structure matching this format exactly (do not include markdown code wrapping or extra text, output raw JSON):
{
  "name": "Suggested Character Name",
  "alias": "suggestedshortalias", // all lowercase, alphanumeric only, no spaces
  "appearance": {
    "body": "Describe their physical build, height description, age range, body type",
    "face": "Describe facial features, eye shape/color, hair style/color, expression details",
    "clothing": "Describe their clothing garments, layers, fabrics, and styling",
    "accessories": "Describe any hats, eyewear, jewelry, or props they are holding",
    "colors": ["List of main color names in their palette"],
    "distinguishingFeatures": "Describe any unique hallmarks: scars, moles, highlights, clothing patterns"
  },
  "personality": "Describe their attitude, posture style, or character archetype"
}
`;

    const responseText = await this.chat([
      { role: 'system', content: systemPrompt },
      { role: 'user', content: promptMessage },
    ]);

    return extractJSON(responseText);
  }
}

export const aiClient = new AIClient();
