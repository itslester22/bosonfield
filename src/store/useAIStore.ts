import { create } from 'zustand';
import { db, ChatMessage } from '../db/database';
import { aiClient } from '../api/client';
import { useProjectStore } from './useProjectStore';
import { useCharacterStore } from './useCharacterStore';

interface AIState {
  messages: ChatMessage[];
  isStreaming: boolean;
  tokensUsed: number;
  
  loadChatMessages: (projectId: string) => Promise<void>;
  sendChatMessage: (projectId: string, text: string) => Promise<void>;
  clearChatHistory: (projectId: string) => Promise<void>;
}

export const useAIStore = create<AIState>((set, get) => ({
  messages: [],
  isStreaming: false,
  tokensUsed: 0,

  loadChatMessages: async (projectId) => {
    try {
      const data = await db.chatMessages
        .where('projectId')
        .equals(projectId)
        .sortBy('timestamp');
      set({ messages: data });
    } catch (error) {
      console.error('Failed to load chat messages:', error);
    }
  },

  sendChatMessage: async (projectId, text) => {
    const userMsg: ChatMessage = {
      id: `msg_user_${Date.now()}`,
      projectId,
      sender: 'user',
      text,
      timestamp: new Date(),
    };

    // Save user message to IndexedDB and update state
    await db.chatMessages.put(userMsg);
    set((state) => ({ messages: [...state.messages, userMsg] }));

    // Prepare context-aware system prompt
    const project = useProjectStore.getState().activeProject;
    const characters = useCharacterStore.getState().characters;
    
    let contextPrompt = `You are a helpful AI Director and Creative Copilot assisting a filmmaker in pre-production. 
Your goal is to answer questions, write details, improve prompts, or iterate on concepts.`;

    if (project) {
      const projectCharNames = characters
        .filter((c) => project.characterIds.includes(c.id))
        .map((c) => `@${c.alias} (${c.name}: ${c.description})`)
        .join(', ');

      const sceneSummaries = project.scenes
        .map((s) => `Scene ${s.sceneNumber} (${s.storyBeat}): Setting="${s.setting}", Action="${s.action}", Mood="${s.mood}"`)
        .join('\n');

      contextPrompt += `

CURRENT WORKSPACE CONTEXT:
- Project Name: "${project.name}"
- Description/Concept: "${project.description}"
- Content Category: "${project.category}"
- Story Theme: "${project.theme}"
- Platform: "${project.platform}"
- Cast / Characters: [${projectCharNames || 'No characters assigned'}]
- Storyboard Scenes:
${sceneSummaries || 'No scenes detailed yet'}
`;
    }

    // Build complete messages list for API call
    const activeMessages = get().messages;
    const apiMessages = [
      { role: 'system' as const, content: contextPrompt },
      ...activeMessages.map((m) => ({
        role: m.sender === 'user' ? ('user' as const) : ('assistant' as const),
        content: m.text,
      })),
    ];

    const assistantMsgId = `msg_asst_${Date.now()}`;
    const assistantMsg: ChatMessage = {
      id: assistantMsgId,
      projectId,
      sender: 'assistant',
      text: '',
      timestamp: new Date(),
    };

    // Add empty assistant message to state to begin streaming
    set((state) => ({
      messages: [...state.messages, assistantMsg],
      isStreaming: true,
    }));

    try {
      let accumulatedText = '';
      await aiClient.chatStream(
        apiMessages,
        (chunk) => {
          accumulatedText += chunk;
          set((state) => ({
            messages: state.messages.map((m) =>
              m.id === assistantMsgId ? { ...m, text: accumulatedText } : m
            ),
          }));
        }
      );

      // Save complete assistant message to IndexedDB
      const finalMsg = { ...assistantMsg, text: accumulatedText };
      await db.chatMessages.put(finalMsg);
      
      // Update token counter roughly (1 word ~= 1.3 tokens)
      const tokenEst = Math.ceil(accumulatedText.split(/\s+/).length * 1.3);
      set((state) => ({
        isStreaming: false,
        tokensUsed: state.tokensUsed + tokenEst,
      }));
    } catch (error: any) {
      console.error('Streaming chat failed:', error);
      const errMsg = `Error: ${error.message || 'Failed to generate response.'}`;
      
      set((state) => ({
        messages: state.messages.map((m) =>
          m.id === assistantMsgId ? { ...m, text: errMsg } : m
        ),
        isStreaming: false,
      }));
      
      await db.chatMessages.put({ ...assistantMsg, text: errMsg });
    }
  },

  clearChatHistory: async (projectId) => {
    try {
      await db.chatMessages.where('projectId').equals(projectId).delete();
      set({ messages: [] });
    } catch (error) {
      console.error('Failed to clear chat history:', error);
    }
  },
}));
