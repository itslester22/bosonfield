import { create } from 'zustand';
import { db, ChatMessage } from '../db/database';
import { aiClient } from '../api/client';
import { useProjectStore } from './useProjectStore';
import { useCharacterStore } from './useCharacterStore';

export const GLOBAL_CHAT_SCOPE = '__global__';

const DEFAULT_SYSTEM_PROMPT =
  'You are an experienced AI Director and Creative Copilot helping a filmmaker write hooks, sharpen storyboards, refine image/video prompts, and maintain character continuity. Give direct, actionable answers without fluff.';

let activeAbortController: AbortController | null = null;

interface AIState {
  messages: ChatMessage[];
  activeScope: string;
  isStreaming: boolean;
  tokensUsed: number;
  includeProjectContext: boolean;
  systemPrompt: string;

  loadChatMessages: (projectId?: string | null) => Promise<void>;
  sendChatMessage: (projectId: string | null | undefined, text: string, images?: string[]) => Promise<void>;
  abortStreaming: () => void;
  clearChatHistory: (projectId?: string | null) => Promise<void>;
  addTokens: (count: number) => void;
  setIncludeProjectContext: (include: boolean) => void;
  setSystemPrompt: (prompt: string) => void;
  resetSystemPrompt: () => void;
}

function resolveScope(projectId?: string | null): string {
  return projectId && projectId.trim() ? projectId : GLOBAL_CHAT_SCOPE;
}

export const useAIStore = create<AIState>((set, get) => ({
  messages: [],
  activeScope: GLOBAL_CHAT_SCOPE,
  isStreaming: false,
  tokensUsed: 0,
  includeProjectContext: true,
  systemPrompt: DEFAULT_SYSTEM_PROMPT,

  addTokens: (count) => {
    if (!Number.isFinite(count) || count <= 0) return;
    set((state) => ({ tokensUsed: state.tokensUsed + Math.round(count) }));
  },

  setIncludeProjectContext: (include) => set({ includeProjectContext: include }),
  setSystemPrompt: (prompt) => set({ systemPrompt: prompt }),
  resetSystemPrompt: () => set({ systemPrompt: DEFAULT_SYSTEM_PROMPT }),

  abortStreaming: () => {
    if (activeAbortController) {
      activeAbortController.abort();
      activeAbortController = null;
    }
    set({ isStreaming: false });
  },

  loadChatMessages: async (projectId) => {
    const scope = resolveScope(projectId);
    try {
      const data = await db.chatMessages
        .where('projectId')
        .equals(scope)
        .sortBy('timestamp');
      set({ messages: data, activeScope: scope });
    } catch (error) {
      console.error('Failed to load chat messages:', error);
      set({ messages: [], activeScope: scope });
    }
  },

  sendChatMessage: async (projectId, text, images) => {
    const scope = resolveScope(projectId);
    if (get().activeScope !== scope) {
      await get().loadChatMessages(scope);
    }

    const userMsg: ChatMessage = {
      id: `msg_user_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      projectId: scope,
      sender: 'user',
      text,
      ...(images && images.length > 0 ? { images } : {}),
      timestamp: new Date(),
    };

    await db.chatMessages.put(userMsg);
    set((state) => ({ messages: [...state.messages, userMsg] }));

    let contextPrompt = get().systemPrompt || DEFAULT_SYSTEM_PROMPT;

    if (get().includeProjectContext) {
      const project = useProjectStore.getState().activeProject;
      const characters = useCharacterStore.getState().characters;

      if (project && scope === project.id) {
        const projectCharNames = characters
          .filter((c) => project.characterIds.includes(c.id))
          .map((c) => `@${c.alias} (${c.name}: ${c.description})`)
          .join('; ');

        const sceneSummaries = project.scenes
          .map(
            (s) =>
              `Scene ${s.sceneNumber} (${s.title} / ${s.storyBeat}): Setting="${s.setting}", Action="${s.action}", Mood="${s.mood}"`
          )
          .join('\n');

        contextPrompt += `

ACTIVE PROJECT CONTEXT:
- Project Name: "${project.name}"
- Aspect Ratio: ${project.aspectRatio || '9:16'} | Platform: ${project.platform}
- Concept: "${project.description}"
- Theme: "${project.theme}"
- Cast: ${projectCharNames || 'None assigned'}
- Scenes:
${sceneSummaries}`;
      }
    }

    const activeMessages = get().messages;
    const apiMessages = [
      { role: 'system' as const, content: contextPrompt },
      ...activeMessages.map((m) => {
        if (m.sender === 'user' && m.images && m.images.length > 0) {
          const validImgs = m.images.filter((img) => !img.startsWith('data:image/svg+xml'));
          if (validImgs.length > 0) {
            return {
              role: 'user' as const,
              content: [
                { type: 'text', text: m.text || 'Analyze the attached image(s).' },
                ...validImgs.map((img) => {
                  const mime = img.match(/data:([^;]+);/)?.[1] || 'image/jpeg';
                  const clean = img.includes(',') ? img.split(',')[1] : img;
                  return { type: 'image_url', image_url: { url: `data:${mime};base64,${clean}` } };
                }),
              ],
            };
          }
        }
        return {
          role: m.sender === 'user' ? ('user' as const) : ('assistant' as const),
          content: m.text,
        };
      }),
    ];

    const assistantMsgId = `msg_asst_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
    const assistantMsg: ChatMessage = {
      id: assistantMsgId,
      projectId: scope,
      sender: 'assistant',
      text: '',
      timestamp: new Date(),
    };

    if (activeAbortController) {
      activeAbortController.abort();
    }
    const controller = new AbortController();
    activeAbortController = controller;

    set((state) => ({
      messages: [...state.messages, assistantMsg],
      isStreaming: true,
    }));

    let accumulatedText = '';
    try {
      await aiClient.chatStream(
        apiMessages,
        (chunk) => {
          accumulatedText += chunk;
          set((state) => ({
            messages: state.messages.map((m) =>
              m.id === assistantMsgId ? { ...m, text: accumulatedText } : m
            ),
          }));
        },
        undefined,
        controller.signal
      );

      const finalMsg = { ...assistantMsg, text: accumulatedText };
      await db.chatMessages.put(finalMsg);
      set({ isStreaming: false });
    } catch (error: any) {
      if (error?.name === 'AbortError') {
        const stoppedText = accumulatedText ? `${accumulatedText}\n\n*(Stopped)*` : '*(Stopped)*';
        const stoppedMsg = { ...assistantMsg, text: stoppedText };
        set((state) => ({
          messages: state.messages.map((m) => (m.id === assistantMsgId ? stoppedMsg : m)),
          isStreaming: false,
        }));
        await db.chatMessages.put(stoppedMsg);
        return;
      }

      console.error('Streaming chat failed:', error);
      const errMsg = `Error: ${error.message || 'Failed to generate response.'}`;
      set((state) => ({
        messages: state.messages.map((m) =>
          m.id === assistantMsgId ? { ...m, text: errMsg } : m
        ),
        isStreaming: false,
      }));
      await db.chatMessages.put({ ...assistantMsg, text: errMsg });
    } finally {
      if (activeAbortController === controller) {
        activeAbortController = null;
      }
    }
  },

  clearChatHistory: async (projectId) => {
    const scope = resolveScope(projectId);
    try {
      await db.chatMessages.where('projectId').equals(scope).delete();
      if (get().activeScope === scope) {
        set({ messages: [] });
      }
    } catch (error) {
      console.error('Failed to clear chat history:', error);
    }
  },
}));
