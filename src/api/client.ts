import { ApiProvider } from '../types/settings';
import { Idea } from '../types/project';
import { Scene } from '../types/scene';
import { ImagePrompt, VideoPrompt } from '../types/prompt';
import { SceneScript, NarrationStyle } from '../types/script';
import { Character } from '../types/character';
import { formatNetworkError, useSettingsStore } from '../store/useSettingsStore';
import { useAIStore } from '../store/useAIStore';

import { CHARACTER_DESIGNER_SYSTEM } from './prompts/characterDesigner';
import { IDEA_GENERATOR_SYSTEM } from './prompts/ideaGenerator';
import { SCENE_BREAKER_SYSTEM } from './prompts/sceneBreaker';
import { IMAGE_PROMPTER_SYSTEM } from './prompts/imagePrompter';
import { VIDEO_PROMPTER_SYSTEM } from './prompts/videoPrompter';
import { SCRIPT_WRITER_SYSTEM } from './prompts/scriptWriter';
import { PROMPT_ENHANCER_SYSTEM } from './prompts/promptEnhancer';

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string | any[];
}

function estimateTokens(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words * 1.35));
}

function trackTokensFromMessages(messages: ChatMessage[], outputText: string, usageTokens?: number) {
  if (typeof usageTokens === 'number' && usageTokens > 0) {
    useAIStore.getState().addTokens(usageTokens);
    return;
  }
  const inputText = messages
    .map((m) =>
      typeof m.content === 'string'
        ? m.content
        : m.content
            .filter((part) => part?.type === 'text')
            .map((part) => part.text || '')
            .join(' ')
    )
    .join(' ');
  useAIStore.getState().addTokens(estimateTokens(inputText) + estimateTokens(outputText));
}

function extractJSON(text: string): any {
  let cleaned = text.trim();

  if (cleaned.startsWith('```')) {
    const endBlockIndex = cleaned.lastIndexOf('```');
    const firstLineEnd = cleaned.indexOf('\n');
    if (firstLineEnd !== -1 && endBlockIndex > firstLineEnd) {
      cleaned = cleaned.substring(firstLineEnd + 1, endBlockIndex).trim();
    }
  }

  const startBrace = cleaned.indexOf('{');
  const startBracket = cleaned.indexOf('[');
  const start =
    startBrace !== -1 && (startBracket === -1 || startBrace < startBracket)
      ? startBrace
      : startBracket;

  if (start !== -1) {
    const endBrace = cleaned.lastIndexOf('}');
    const endBracket = cleaned.lastIndexOf(']');
    const end = Math.max(endBrace, endBracket);
    if (end > start) {
      cleaned = cleaned.substring(start, end + 1);
    }
  }

  try {
    return JSON.parse(cleaned);
  } catch {
    const openers: string[] = [];
    let inString = false;
    let escape = false;
    for (const ch of cleaned) {
      if (escape) {
        escape = false;
        continue;
      }
      if (ch === '\\' && inString) {
        escape = true;
        continue;
      }
      if (ch === '"') {
        inString = !inString;
        continue;
      }
      if (inString) continue;
      if (ch === '{' || ch === '[') openers.push(ch);
      else if (ch === '}' || ch === ']') openers.pop();
    }
    let repaired = cleaned;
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
        'AI response was not valid JSON. The output may have been cut short — try increasing Max Response Tokens in Settings.'
      );
    }
  }
}

export function getProxyUrl(baseUrl: string): string {
  const isDev = import.meta.env.DEV;
  const cleanUrl = baseUrl.trim().replace(/\/+$/, '');
  if (!isDev) {
    return `${cleanUrl}/chat/completions`;
  }

  const match = cleanUrl.match(/^(https?):\/\/([^/]+)(.*)$/);
  if (match) {
    const [, protocol, host, rest] = match;
    return `/api/proxy/${protocol}/${host}${rest}/chat/completions`;
  }

  return `${cleanUrl}/chat/completions`;
}

function toImageUrlPart(dataUrl: string) {
  const mimeType = dataUrl.match(/data:([^;]+);/)?.[1] || 'image/jpeg';
  const cleanBase64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
  return {
    type: 'image_url',
    image_url: { url: `data:${mimeType};base64,${cleanBase64}` },
  };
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

  async chat(
    messages: ChatMessage[],
    temperature?: number,
    maxTokensOverride?: number,
    signal?: AbortSignal
  ): Promise<string> {
    const provider = this.getProvider();
    const settingsStore = useSettingsStore.getState();

    if (!provider.model?.trim()) {
      const msg = 'No AI model configured. Open Settings and enter a Model ID first.';
      settingsStore.setConnectionStatus('fail', msg);
      throw new Error(msg);
    }

    const body = {
      model: provider.model,
      messages,
      temperature: temperature ?? provider.temperature,
      max_tokens: maxTokensOverride ?? provider.maxTokens,
      stream: false,
    };

    let response: Response;
    try {
      response = await fetch(getProxyUrl(provider.baseUrl), {
        method: 'POST',
        headers: this.getHeaders(provider),
        body: JSON.stringify(body),
        signal,
      });
    } catch (err: any) {
      if (err?.name === 'AbortError') throw err;
      const friendly = formatNetworkError(err, provider);
      settingsStore.setConnectionStatus('fail', friendly);
      throw new Error(friendly);
    }

    if (!response.ok) {
      const errorText = await response.text();
      const friendly = `AI API request failed: HTTP ${response.status} - ${errorText.slice(0, 260) || 'Unknown error'}`;
      settingsStore.setConnectionStatus('fail', friendly);
      throw new Error(friendly);
    }

    const rawText = await response.text();
    settingsStore.setConnectionStatus('ok', null);

    let parsedJson: any = null;
    let jsonParseError = false;
    try {
      parsedJson = JSON.parse(rawText);
    } catch {
      jsonParseError = true;
    }

    if (!jsonParseError && parsedJson !== null) {
      const content: string =
        parsedJson.choices?.[0]?.message?.content ??
        parsedJson.choices?.[0]?.text ??
        '';
      if (content) {
        trackTokensFromMessages(messages, content, parsedJson.usage?.total_tokens);
        return content;
      }
      const finishReason = parsedJson.choices?.[0]?.finish_reason ?? 'unknown';
      throw new Error(
        `AI returned an empty response (finish_reason: "${finishReason}"). Try increasing Max Response Tokens in Settings.`
      );
    }

    let fullText = '';
    for (const line of rawText.split('\n')) {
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
          // ignore malformed SSE chunk
        }
      }
    }

    if (fullText) {
      trackTokensFromMessages(messages, fullText);
      return fullText;
    }

    throw new Error(`Unexpected response format from AI API: ${rawText.slice(0, 200)}`);
  }

  async chatStream(
    messages: ChatMessage[],
    onChunk: (text: string) => void,
    temperature?: number,
    signal?: AbortSignal
  ): Promise<string> {
    const provider = this.getProvider();
    const settingsStore = useSettingsStore.getState();

    if (!provider.model?.trim()) {
      const msg = 'No AI model configured. Open Settings and enter a Model ID first.';
      settingsStore.setConnectionStatus('fail', msg);
      throw new Error(msg);
    }

    const body = {
      model: provider.model,
      messages,
      temperature: temperature ?? provider.temperature,
      max_tokens: provider.maxTokens,
      stream: true,
    };

    let response: Response;
    try {
      response = await fetch(getProxyUrl(provider.baseUrl), {
        method: 'POST',
        headers: this.getHeaders(provider),
        body: JSON.stringify(body),
        signal,
      });
    } catch (err: any) {
      if (err?.name === 'AbortError') throw err;
      const friendly = formatNetworkError(err, provider);
      settingsStore.setConnectionStatus('fail', friendly);
      throw new Error(friendly);
    }

    if (!response.ok) {
      const errorText = await response.text();
      const friendly = `AI API streaming request failed: HTTP ${response.status} - ${errorText.slice(0, 260)}`;
      settingsStore.setConnectionStatus('fail', friendly);
      throw new Error(friendly);
    }

    settingsStore.setConnectionStatus('ok', null);

    const reader = response.body?.getReader();
    if (!reader) {
      throw new Error('Response body is not readable for streaming.');
    }

    const decoder = new TextDecoder('utf-8');
    let fullText = '';
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        const cleanLine = line.trim();
        if (!cleanLine || cleanLine === 'data: [DONE]') continue;
        if (cleanLine.startsWith('data: ')) {
          try {
            const parsed = JSON.parse(cleanLine.substring(6));
            const contentChunk = parsed.choices?.[0]?.delta?.content || '';
            if (contentChunk) {
              fullText += contentChunk;
              onChunk(contentChunk);
            }
          } catch {
            // ignore incomplete SSE line
          }
        }
      }
    }

    trackTokensFromMessages(messages, fullText);
    return fullText;
  }

  private buildUserContent(
    text: string,
    characterImages?: string[],
    sceneImage?: string
  ): string | any[] {
    const validCharImages = (characterImages || []).filter(
      (img) => Boolean(img) && !img.startsWith('data:image/svg+xml')
    ).slice(0, 3);
    const hasSceneImage = Boolean(sceneImage) && !sceneImage!.startsWith('data:image/svg+xml');

    if (validCharImages.length === 0 && !hasSceneImage) return text;

    const contentParts: any[] = [{ type: 'text', text }];

    if (hasSceneImage && sceneImage) {
      contentParts[0].text +=
        '\n\n[A generated STILL scene frame is attached below. Match motion, dialogue, and details accurately to this exact image.]';
      contentParts.push(toImageUrlPart(sceneImage));
    }

    if (validCharImages.length > 0) {
      contentParts[0].text += `\n\n[${validCharImages.length} character reference image${validCharImages.length > 1 ? 's are' : ' is'} attached below. Preserve their faces, outfits, colors, and accessories consistently.]`;
      validCharImages.forEach((img) => {
        contentParts.push(toImageUrlPart(img));
      });
    }

    return contentParts;
  }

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

  async generateStoryboard(
    idea: Idea,
    characterSnippet?: string,
    characterImages?: string[],
    options?: {
      sceneCount?: number;
      sceneDuration?: number;
      visualStyle?: string;
      aspectRatio?: string;
      customPrompt?: string;
      signal?: AbortSignal;
    }
  ): Promise<Partial<Scene>[]> {
    const rawCount = options?.sceneCount ?? 6;
    const sceneCount = Math.min(12, Math.max(2, Math.round(rawCount)));
    const sceneDuration = options?.sceneDuration ?? 10;

    const promptText = `
Generate a ${sceneCount}-scene storyboard breakdown based on this story concept:
${options?.customPrompt ? `User Story Prompt (PRIMARY SOURCE):\n${options.customPrompt}\n` : ''}
Title: ${idea.title}
Concept: ${idea.concept}
Hook line: ${idea.hookLine}
Target Emotion: ${idea.targetEmotion}
${options?.visualStyle ? `Visual Style: ${options.visualStyle}` : ''}
${options?.aspectRatio ? `Aspect Ratio: ${options.aspectRatio}` : ''}
Target Duration per Scene: ${sceneDuration} seconds
${idea.scenes_preview?.length ? `Reference Beats: ${idea.scenes_preview.join(' -> ')}` : ''}

${characterSnippet ? `MANDATORY CHARACTER(S) — KEEP CONSISTENT ACROSS SCENES (USE THEIR @alias AND EXACT OUTFIT/TRAITS):\n${characterSnippet}` : ''}

CRITICAL: Return EXACTLY ${sceneCount} scenes numbered 1 through ${sceneCount} in the "scenes" JSON array. Set "duration": ${sceneDuration} on every scene. Scale the story arc cleanly from hook (Scene 1) to ending (Scene ${sceneCount}).
`;

    const userContent = this.buildUserContent(promptText, characterImages);
    const responseText = await this.chat(
      [
        { role: 'system', content: SCENE_BREAKER_SYSTEM },
        { role: 'user', content: userContent },
      ],
      undefined,
      16384,
      options?.signal
    );

    const result = extractJSON(responseText);
    return Array.isArray(result.scenes) ? result.scenes : [];
  }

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
    characterImages?: string[];
    customModifiers?: string[];
    negativePrompt?: string;
    aspectRatio?: string;
    previousScenePrompt?: string;
  }): Promise<Omit<ImagePrompt, 'id' | 'sceneId' | 'createdAt'>> {
    const promptText = `
Generate a master image prompt for Scene ${params.sceneNumber} (${params.sceneBeat}):
Description: ${params.sceneDescription}
Setting: ${params.setting}
Action: ${params.action}
Atmosphere Mood: ${params.mood}
Camera & Lens Rig: ${params.cameraConfig}
Lighting & Atmosphere Rig: ${params.lightingConfig}
Style Preset details: ${params.stylePreset}
${params.aspectRatio ? `Aspect Ratio Target: ${params.aspectRatio}. CRITICAL: Start assembledPrompt with the orientation tag matching ${params.aspectRatio}.` : ''}
${params.characterSnippet ? `MANDATORY CHARACTER(S) — MUST APPEAR EXACTLY AS DESCRIBED (DO NOT SWAP OUTFIT, HAIR, OR EYES): ${params.characterSnippet}` : ''}
${params.characterImages && params.characterImages.length > 0 ? '[Character reference image(s) attached — preserve every visual detail from BOTH the text character sheet above and the attached reference image(s)]' : ''}
${params.previousScenePrompt ? `[PREVIOUS SCENE PROMPT FOR CONTINUITY]: "${params.previousScenePrompt}"\nCarry over wardrobe, props, and style verbatim unless changed.` : ''}
${params.customModifiers && params.customModifiers.length > 0 ? `Custom Modifiers: ${params.customModifiers.join(', ')}` : ''}
${params.negativePrompt ? `Exclude: ${params.negativePrompt}` : ''}
`;

    const userContent = this.buildUserContent(promptText, params.characterImages);
    const responseText = await this.chat([
      { role: 'system', content: IMAGE_PROMPTER_SYSTEM },
      { role: 'user', content: userContent },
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

  async generateVideoPrompt(params: {
    sceneNumber: number;
    sceneDescription: string;
    setting: string;
    action: string;
    cameraConfig: string;
    lightingConfig: string;
    characterSnippet?: string;
    characterImages?: string[];
    sceneImage?: string;
    continuityNote?: string;
    aspectRatio?: string;
  }): Promise<Omit<VideoPrompt, 'id' | 'sceneId' | 'createdAt'>> {
    const promptText = `
Write video generation motion prompts for Scene ${params.sceneNumber}:
Description: ${params.sceneDescription}
Setting: ${params.setting}
Action taking place: ${params.action}
Camera & Lens Rig: ${params.cameraConfig}
Lighting & Atmosphere Rig: ${params.lightingConfig}
${params.aspectRatio ? `Aspect Ratio Target: ${params.aspectRatio}. CRITICAL: ALL prompt variants (veoPrompt, runwayPrompt, klingPrompt, wanLtxPrompt, generalPrompt) MUST begin with the framing tag matching ${params.aspectRatio}.` : ''}
${params.characterSnippet ? `MANDATORY CHARACTER(S) — MUST APPEAR EXACTLY AS DESCRIBED (DO NOT SWAP OUTFIT, HAIR, OR EYES): ${params.characterSnippet}` : ''}
${params.characterImages && params.characterImages.length > 0 ? '[Character reference image(s) attached — preserve every visual detail from BOTH the text character sheet above and the attached reference image(s)]' : ''}
${params.sceneImage ? '[Generated STILL scene frame attached — animate directly from this starting image]' : ''}
${params.continuityNote ? `Continuity from previous scene: ${params.continuityNote}` : ''}
`;

    const userContent = this.buildUserContent(promptText, params.characterImages, params.sceneImage);
    const responseText = await this.chat([
      { role: 'system', content: VIDEO_PROMPTER_SYSTEM },
      { role: 'user', content: userContent },
    ]);

    const result = extractJSON(responseText);
    return {
      veoPrompt: result.veoPrompt || '',
      runwayPrompt: result.runwayPrompt || '',
      klingPrompt: result.klingPrompt || '',
      wanLtxPrompt: result.wanLtxPrompt || result.generalPrompt || '',
      generalPrompt: result.generalPrompt || '',
      motionBreakdown: result.motionBreakdown || { seconds_0_3: '', seconds_3_7: '', seconds_7_10: '' },
      camera: result.camera || { type: 'MS', movement: 'static', speed: 'medium' },
      continuityNote: result.continuityNote || '',
    };
  }

  async generateScript(params: {
    sceneNumber: number;
    sceneDescription: string;
    action: string;
    narrationStyle: NarrationStyle;
    characterSnippet?: string;
    characterImages?: string[];
    sceneImage?: string;
    customDirection?: string;
    setting?: string;
    mood?: string;
    duration?: number;
    previousNarration?: string;
  }): Promise<Omit<SceneScript, 'id' | 'sceneId' | 'createdAt'>> {
    const duration = params.duration || 10;
    const maxWords = Math.max(8, Math.round(duration * 2.5));
    const promptMessage = `
Write a ${duration}-second narration script for Scene ${params.sceneNumber} in style "${params.narrationStyle}":
Description: ${params.sceneDescription}
${params.setting ? `Setting: ${params.setting}` : ''}
Visual Action: ${params.action}
${params.mood ? `Mood: ${params.mood}` : ''}
${params.characterSnippet ? `Character details: ${params.characterSnippet}` : ''}
${params.previousNarration ? `Previous Scene Narration (continue smoothly from this): "${params.previousNarration}"` : ''}
${params.sceneImage ? '[Generated STILL scene frame attached — align tone and pacing with the exact image]' : ''}
${params.customDirection ? `\nUSER VOICEOVER DIRECTION (HIGHEST PRIORITY — FOLLOW CLOSELY):\n${params.customDirection}\n` : ''}
Ensure narration is strictly ${maxWords} words or less!
`;

    const userContent = this.buildUserContent(promptMessage, params.characterImages, params.sceneImage);
    const responseText = await this.chat([
      { role: 'system', content: SCRIPT_WRITER_SYSTEM },
      { role: 'user', content: userContent },
    ]);

    const result = extractJSON(responseText);
    const narration = result.narration || '';
    const words = narration.trim().split(/\s+/).filter(Boolean).length;
    return {
      narration,
      wordCount: result.wordCount || words,
      estimatedDuration: result.estimatedDuration || Number((words * 0.4).toFixed(1)),
      visualAction: result.visualAction || params.action,
      soundEffects: result.soundEffects || [],
      musicMood: result.musicMood || '',
      pacing: result.pacing || '',
      transition: result.transition || '',
      emotionLevel: result.emotionLevel || 5,
      narrationStyle: result.narrationStyle || params.narrationStyle,
    };
  }

  async enhancePromptText(rawPrompt: string): Promise<string> {
    const responseText = await this.chat([
      { role: 'system', content: PROMPT_ENHANCER_SYSTEM },
      { role: 'user', content: `Enhance this prompt: "${rawPrompt}"` },
    ]);

    const result = extractJSON(responseText);
    return result.enhancedPrompt || rawPrompt;
  }

  async tweakPrompt(
    currentPrompt: string,
    instruction: string,
    kind: 'image' | 'video' | 'script' = 'image'
  ): Promise<string> {
    const system = `You are a precision prompt editor for AI ${kind} generation. Revise ONLY what the user asked for while preserving character continuity, wardrobe, aspect ratio tag, and camera/lighting style. Return plain revised text ONLY with no markdown fences, quotes, or commentary.`;
    const responseText = await this.chat([
      { role: 'system', content: system },
      {
        role: 'user',
        content: `CURRENT PROMPT:\n${currentPrompt}\n\nCHANGE REQUEST:\n${instruction}`,
      },
    ]);
    return responseText.trim().replace(/^["']|["']$/g, '');
  }

  async generateCharacter(
    rawInput: string
  ): Promise<Omit<Character, 'id' | 'createdAt' | 'updatedAt' | 'variants' | 'referenceImages' | 'promptSnippet'>> {
    const responseText = await this.chat([
      { role: 'system', content: CHARACTER_DESIGNER_SYSTEM },
      { role: 'user', content: `Analyze this description and structure a character sheet profile: "${rawInput}"` },
    ]);
    return extractJSON(responseText);
  }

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

Always output raw JSON only:
{
  "ideas": [
    {
      "title": "Catchy Title",
      "concept": "Decompiled core concept description",
      "hookLine": "Opening hook line",
      "hookScore": 8,
      "targetEmotion": "Target emotion",
      "scenes_preview": ["Scene 1", "Scene 2", "Scene 3", "Scene 4", "Scene 5", "Scene 6"]
    }
  ]
}
`;

    const responseText = await this.chat(
      [
        { role: 'system', content: 'You are a senior creative director and script analyst.' },
        { role: 'user', content: promptMessage },
      ],
      undefined,
      16384
    );
    const result = extractJSON(responseText);
    return result.ideas || [];
  }

  async decompileScriptToStoryboard(params: {
    scriptText: string;
    characterSnippet?: string;
    sceneCount?: number;
  }): Promise<Partial<Scene>[]> {
    const sceneCount = Math.min(12, Math.max(2, Math.round(params.sceneCount ?? 6)));
    const promptMessage = `
Analyze the following video script:
---
${params.scriptText}
---

${params.characterSnippet ? `MANDATORY CHARACTER(S) — INCORPORATE CONSISTENTLY:\n${params.characterSnippet}` : ''}

Decompile and map this script directly into EXACTLY ${sceneCount} cinematic storyboard scenes numbered 1 through ${sceneCount}, scaling the story arc cleanly from hook (Scene 1) to ending (Scene ${sceneCount}).

Always output raw JSON only:
{
  "scenes": [
    {
      "sceneNumber": 1,
      "title": "Scene Title",
      "storyBeat": "hook",
      "duration": 10,
      "description": "Short overall description",
      "setting": "Specific environment details",
      "action": "Detailed action in this scene",
      "mood": "Atmospheric mood keywords",
      "camera": { "shotType": "CU", "angle": "eye_level", "movement": "static", "movementSpeed": "medium" },
      "lighting": { "setup": "natural", "temperature": 5000, "mood": "atmospheric mood" }
    }
  ]
}
`;

    const responseText = await this.chat(
      [
        { role: 'system', content: 'You are a cinematic director and script analyst.' },
        { role: 'user', content: promptMessage },
      ],
      undefined,
      16384
    );
    const result = extractJSON(responseText);
    return Array.isArray(result.scenes) ? result.scenes : [];
  }

  async analyzeCharacterImage(imageBase64: string): Promise<any> {
    const promptMessage = [
      {
        type: 'text',
        text: 'Analyze this character reference image. Extract and structure their visual attributes into the requested JSON format for text-to-image consistency.',
      },
      toImageUrlPart(imageBase64),
    ];

    const systemPrompt = `
You are a professional character concept designer and visual inspector.
Return raw JSON only:
{
  "name": "Suggested Character Name",
  "alias": "suggestedshortalias",
  "appearance": {
    "body": "Physical build, height, age range",
    "face": "Facial features, eyes, hair, expression",
    "clothing": "Garments, layers, fabrics, styling",
    "accessories": "Hats, eyewear, jewelry, props",
    "colors": ["Main color names"],
    "distinguishingFeatures": "Unique hallmarks"
  },
  "personality": "Attitude, posture, archetype"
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
