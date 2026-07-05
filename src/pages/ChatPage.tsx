import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Send,
  ImagePlus,
  X,
  Bot,
  User,
  Loader2,
  Paperclip,
  Trash2,
  Copy,
  Check,
  ChevronDown,
  Sparkles,
  AlertCircle,
} from 'lucide-react';
import { getProxyUrl } from '../api/client';
import { useSettingsStore } from '../store/useSettingsStore';
import { useProjectStore } from '../store/useProjectStore';
import { useCharacterStore } from '../store/useCharacterStore';
import { toast } from 'sonner';

// ─── Types ────────────────────────────────────────────────────────────────────

interface ImageAttachment {
  id: string;
  name: string;
  dataUrl: string; // base64 data URL
  mimeType: string;
  previewUrl: string;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  images?: ImageAttachment[];
  timestamp: Date;
  error?: boolean;
}

// ─── Helper: base64 encode file ────────────────────────────────────────────────
function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      // Strip data URL prefix, return raw base64
      const base64 = result.split(',')[1];
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function uid(): string {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

// ─── SSE stream reader ─────────────────────────────────────────────────────────
async function streamChat(
  messages: any[],
  onChunk: (text: string) => void,
  signal: AbortSignal
): Promise<void> {
  const provider = useSettingsStore.getState().getActiveProvider();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (provider.apiKey) {
    headers['Authorization'] = `Bearer ${provider.apiKey}`;
  }

  const body = {
    model: provider.model,
    messages,
    temperature: provider.temperature,
    max_tokens: provider.maxTokens,
    stream: true,
  };

  const url = getProxyUrl(provider.baseUrl);
  const response = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
    signal,
  });

  if (!response.ok) {
    const txt = await response.text();
    throw new Error(`API error ${response.status}: ${txt}`);
  }

  const reader = response.body?.getReader();
  if (!reader) throw new Error('Response body is not readable');

  const decoder = new TextDecoder('utf-8');
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';

    for (const line of lines) {
      const clean = line.trim();
      if (!clean || clean === 'data: [DONE]') continue;
      if (clean.startsWith('data: ')) {
        try {
          const parsed = JSON.parse(clean.substring(6));
          const chunk =
            parsed.choices?.[0]?.delta?.content ||
            parsed.choices?.[0]?.message?.content ||
            '';
          if (chunk) onChunk(chunk);
        } catch {
          // ignore partial lines
        }
      }
    }
  }
}

// ─── Message bubble ────────────────────────────────────────────────────────────
const MessageBubble: React.FC<{ msg: ChatMessage; onCopy: (text: string) => void }> = ({
  msg,
  onCopy,
}) => {
  const isUser = msg.role === 'user';
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    onCopy(msg.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: isUser ? 'row-reverse' : 'row',
        gap: '12px',
        alignItems: 'flex-start',
        marginBottom: '20px',
        animation: 'fadeSlideUp 0.2s ease',
      }}
    >
      {/* Avatar */}
      <div
        style={{
          width: '34px',
          height: '34px',
          borderRadius: '50%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
          background: isUser
            ? 'linear-gradient(135deg, var(--accent-primary), var(--accent-secondary))'
            : 'var(--bg-tertiary)',
          border: '1px solid var(--border-subtle)',
          boxShadow: isUser ? 'var(--shadow-glow)' : 'none',
        }}
      >
        {isUser ? <User size={16} color="white" /> : <Bot size={16} color="var(--text-secondary)" />}
      </div>

      {/* Bubble */}
      <div style={{ maxWidth: '75%', display: 'flex', flexDirection: 'column', gap: '6px', alignItems: isUser ? 'flex-end' : 'flex-start' }}>
        {/* Image attachments */}
        {msg.images && msg.images.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', justifyContent: isUser ? 'flex-end' : 'flex-start' }}>
            {msg.images.map((img) => (
              <img
                key={img.id}
                src={img.previewUrl}
                alt={img.name}
                style={{
                  maxWidth: '220px',
                  maxHeight: '180px',
                  borderRadius: '10px',
                  objectFit: 'cover',
                  border: '1px solid var(--border-subtle)',
                  boxShadow: 'var(--shadow-md)',
                }}
              />
            ))}
          </div>
        )}

        {/* Text */}
        {msg.content && (
          <div
            style={{
              background: isUser
                ? 'linear-gradient(135deg, var(--accent-primary), #7c3aed)'
                : msg.error
                ? 'rgba(239,68,68,0.08)'
                : 'var(--bg-secondary)',
              color: isUser ? 'white' : msg.error ? '#f87171' : 'var(--text-primary)',
              padding: '12px 16px',
              borderRadius: isUser ? '18px 4px 18px 18px' : '4px 18px 18px 18px',
              fontSize: '14px',
              lineHeight: '1.65',
              border: msg.error ? '1px solid rgba(239,68,68,0.3)' : '1px solid var(--border-subtle)',
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
              position: 'relative',
            }}
          >
            {msg.error && (
              <span style={{ marginRight: '6px' }}>
                <AlertCircle size={14} style={{ display: 'inline', verticalAlign: 'middle' }} />
              </span>
            )}
            {msg.content}
          </div>
        )}

        {/* Footer: timestamp + copy */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            flexDirection: isUser ? 'row-reverse' : 'row',
          }}
        >
          <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
            {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
          {msg.role === 'assistant' && msg.content && (
            <button
              onClick={handleCopy}
              title="Copy"
              style={{
                background: 'none',
                border: 'none',
                padding: '2px',
                cursor: 'pointer',
                color: copied ? 'var(--accent-primary)' : 'var(--text-muted)',
                display: 'flex',
                alignItems: 'center',
                transition: 'color 0.15s',
              }}
            >
              {copied ? <Check size={12} /> : <Copy size={12} />}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

// ─── Typing indicator ──────────────────────────────────────────────────────────
const TypingIndicator: React.FC = () => (
  <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start', marginBottom: '20px' }}>
    <div
      style={{
        width: '34px',
        height: '34px',
        borderRadius: '50%',
        background: 'var(--bg-tertiary)',
        border: '1px solid var(--border-subtle)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
      }}
    >
      <Bot size={16} color="var(--text-secondary)" />
    </div>
    <div
      style={{
        background: 'var(--bg-secondary)',
        border: '1px solid var(--border-subtle)',
        borderRadius: '4px 18px 18px 18px',
        padding: '14px 18px',
        display: 'flex',
        gap: '5px',
        alignItems: 'center',
      }}
    >
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          style={{
            width: '7px',
            height: '7px',
            borderRadius: '50%',
            background: 'var(--text-muted)',
            animation: `typingDot 1.2s ease-in-out ${i * 0.2}s infinite`,
          }}
        />
      ))}
    </div>
  </div>
);

// ─── Main ChatPage ─────────────────────────────────────────────────────────────
const ChatPage: React.FC = () => {
  const activeProject = useProjectStore((s) => s.activeProject);
  const characters = useCharacterStore((s) => s.characters);
  const [includeProjectContext, setIncludeProjectContext] = useState(true);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [images, setImages] = useState<ImageAttachment[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [showScrollBtn, setShowScrollBtn] = useState(false);
  const [systemPrompt, setSystemPrompt] = useState('You are a helpful AI assistant for video creators. You can analyze images, brainstorm ideas, write scripts, and help with any creative task.');

  const bottomRef = useRef<HTMLDivElement>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const provider = useSettingsStore((s) => s.settings.api.providers.find(
    (p) => p.id === s.settings.api.activeProviderId
  ));

  // Auto-scroll to bottom
  const scrollToBottom = useCallback((smooth = true) => {
    bottomRef.current?.scrollIntoView({ behavior: smooth ? 'smooth' : 'instant' });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  const handleScroll = () => {
    if (!scrollAreaRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = scrollAreaRef.current;
    setShowScrollBtn(scrollHeight - scrollTop - clientHeight > 120);
  };

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = Math.min(textareaRef.current.scrollHeight, 160) + 'px';
    }
  }, [input]);

  // ─── Image handling ───────────────────────────────────────────────────────────
  const processFiles = useCallback(async (files: FileList | File[]) => {
    const imageFiles = Array.from(files).filter((f) => f.type.startsWith('image/'));
    if (imageFiles.length === 0) {
      toast.error('Only image files are supported');
      return;
    }
    const MAX = 4;
    const toProcess = imageFiles.slice(0, MAX - images.length);

    for (const file of toProcess) {
      const [dataUrl, previewUrl] = await Promise.all([
        fileToDataUrl(file), 
        fileToDataUrl(file),
      ]);
      const base64 = dataUrl.split(',')[1];
      setImages((prev) => [
        ...prev,
        {
          id: uid(),
          name: file.name,
          dataUrl: base64,
          mimeType: file.type,
          previewUrl,
        },
      ]);
    }
  }, [images.length]);

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) processFiles(e.target.files);
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files) processFiles(e.dataTransfer.files);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => setIsDragging(false);

  const removeImage = (id: string) => {
    setImages((prev) => prev.filter((img) => img.id !== id));
  };

  // ─── Send message ─────────────────────────────────────────────────────────────
  const sendMessage = async () => {
    const text = input.trim();
    if (!text && images.length === 0) return;
    if (isStreaming) return;

    // Build user message
    const userMsg: ChatMessage = {
      id: uid(),
      role: 'user',
      content: text,
      images: [...images],
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setImages([]);
    setIsStreaming(true);

    // Build API message content (multimodal if images present)
    const buildContent = (msg: ChatMessage) => {
      if (!msg.images || msg.images.length === 0) return msg.content;
      const parts: any[] = [];
      if (msg.content) {
        parts.push({ type: 'text', text: msg.content });
      }
      for (const img of msg.images) {
        parts.push({
          type: 'image_url',
          image_url: {
            url: `data:${img.mimeType};base64,${img.dataUrl}`,
            detail: 'high',
          },
        });
      }
      return parts;
    };

    // Construct full messages array for API
    let finalSystemPrompt = systemPrompt;
    if (includeProjectContext && activeProject) {
      const projectCharNames = characters
        .filter((c) => activeProject.characterIds.includes(c.id))
        .map((c) => `@${c.alias} (${c.name}: ${c.description || 'No description'})`)
        .join(', ');

      const sceneSummaries = activeProject.scenes
        .map((s) => {
          let summary = `Scene ${s.sceneNumber} (${s.storyBeat}): Setting="${s.setting || 'N/A'}", Action="${s.action || 'N/A'}", Mood="${s.mood || 'N/A'}"`;
          if (s.script) {
            summary += `, Narration/Script="${s.script.narration || 'N/A'}"`;
            if (s.script.soundEffects && s.script.soundEffects.length > 0) {
              summary += `, SFX=[${s.script.soundEffects.join(', ')}]`;
            }
          }
          return summary;
        })
        .join('\n');

      finalSystemPrompt += `

CURRENT ACTIVE PROJECT CONTEXT:
- Project Name: "${activeProject.name}"
- Description/Concept: "${activeProject.description || 'No description provided'}"
- Content Category: "${activeProject.category || 'N/A'}"
- Story Theme: "${activeProject.theme || 'N/A'}"
- Platform: "${activeProject.platform || 'N/A'}"
- Cast / Characters: [${projectCharNames || 'No characters assigned'}]
- Storyboard Scenes:
${sceneSummaries || 'No scenes detailed yet'}
`;
    }

    const apiMessages: any[] = [
      { role: 'system', content: finalSystemPrompt },
      ...messages.map((m) => ({
        role: m.role,
        content: buildContent(m),
      })),
      { role: 'user', content: buildContent(userMsg) },
    ];

    // Placeholder streaming assistant message
    const assistantId = uid();
    setMessages((prev) => [
      ...prev,
      {
        id: assistantId,
        role: 'assistant',
        content: '',
        timestamp: new Date(),
      },
    ]);

    abortRef.current = new AbortController();

    try {
      await streamChat(
        apiMessages,
        (chunk) => {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId ? { ...m, content: m.content + chunk } : m
            )
          );
        },
        abortRef.current.signal
      );
    } catch (err: any) {
      if (err.name === 'AbortError') return;
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? { ...m, content: err.message || 'Something went wrong.', error: true }
            : m
        )
      );
      toast.error('Chat error: ' + (err.message || 'Unknown error'));
    } finally {
      setIsStreaming(false);
      abortRef.current = null;
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const stopStreaming = () => {
    abortRef.current?.abort();
    setIsStreaming(false);
  };

  const clearConversation = () => {
    setMessages([]);
    setImages([]);
    toast.success('Conversation cleared');
  };

  const copyText = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success('Copied to clipboard');
  };

  // ─── Render ───────────────────────────────────────────────────────────────────
  const containerStyle: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    maxWidth: '900px',
    margin: '0 auto',
    gap: '0',
  };

  return (
    <div style={containerStyle}>
      {/* ── Keyframe styles injected once ── */}
      <style>{`
        @keyframes fadeSlideUp {
          from { opacity: 0; transform: translateY(8px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        @keyframes typingDot {
          0%, 80%, 100% { opacity: 0.3; transform: scale(0.8); }
          40%            { opacity: 1;   transform: scale(1); }
        }
        .chat-textarea:focus { outline: none; }
        .chat-textarea::placeholder { color: var(--text-muted); }
        .project-context-label:hover { border-color: var(--accent-primary) !important; }
      `}</style>

      {/* ── Header ── */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingBottom: '20px',
          borderBottom: '1px solid var(--border-subtle)',
          marginBottom: '0',
          flexShrink: 0,
        }}
      >
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Sparkles size={22} color="var(--accent-primary)" />
            AI Chat Studio
          </h1>
          <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '4px' }}>
            Chat freely • Send images • Get creative assistance
            {provider && (
              <span
                style={{
                  marginLeft: '12px',
                  padding: '2px 8px',
                  background: 'var(--bg-tertiary)',
                  borderRadius: '99px',
                  fontSize: '11px',
                  color: 'var(--text-secondary)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                {provider.name} · {provider.model}
              </span>
            )}
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px' }}>
          {messages.length > 0 && (
            <button
              onClick={clearConversation}
              title="Clear conversation"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '8px 14px',
                background: 'var(--bg-secondary)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--radius-sm)',
                color: 'var(--text-secondary)',
                fontSize: '13px',
                cursor: 'pointer',
                transition: 'all 0.15s',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.borderColor = '#ef4444';
                e.currentTarget.style.color = '#ef4444';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.borderColor = 'var(--border-subtle)';
                e.currentTarget.style.color = 'var(--text-secondary)';
              }}
            >
              <Trash2 size={14} />
              Clear
            </button>
          )}
        </div>
      </div>

      {/* ── Active Project Context Banner ── */}
      {activeProject ? (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '12px 16px',
            background: 'linear-gradient(135deg, rgba(124, 58, 237, 0.08), rgba(99, 102, 241, 0.08))',
            border: '1px solid rgba(124, 58, 237, 0.2)',
            borderRadius: 'var(--radius-md)',
            marginTop: '16px',
            fontSize: '13px',
            color: 'var(--text-primary)',
            backdropFilter: 'blur(8px)',
            boxShadow: 'var(--shadow-sm)',
            transition: 'all 0.3s ease',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '18px', display: 'flex', alignItems: 'center' }}>🎬</span>
            <div>
              <span style={{ color: 'var(--text-muted)', fontSize: '10px', textTransform: 'uppercase', letterSpacing: '0.05em', display: 'block', fontWeight: 700 }}>Connected Project</span>
              <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{activeProject.name}</span>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)', marginLeft: '8px' }}>({activeProject.category || 'Draft'})</span>
            </div>
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', userSelect: 'none', background: 'var(--bg-tertiary)', padding: '6px 12px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)', transition: 'all 0.15s' }} className="project-context-label">
            <input
              type="checkbox"
              checked={includeProjectContext}
              onChange={(e) => setIncludeProjectContext(e.target.checked)}
              style={{
                accentColor: 'var(--accent-primary)',
                width: '14px',
                height: '14px',
                margin: 0,
                cursor: 'pointer',
              }}
            />
            <span style={{ fontSize: '12px', fontWeight: 500, color: 'var(--text-secondary)' }}>Include project data</span>
          </label>
        </div>
      ) : (
        <div
          style={{
            padding: '12px 16px',
            background: 'var(--bg-secondary)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--radius-md)',
            marginTop: '16px',
            fontSize: '13px',
            color: 'var(--text-muted)',
            textAlign: 'center',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
          }}
        >
          <span>ℹ️</span>
          <span>No active project selected. Choose a project from the header to discuss it in this chat.</span>
        </div>
      )}

      {/* ── System prompt (collapsible) ── */}
      <details
        style={{
          background: 'var(--bg-secondary)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-sm)',
          marginBottom: '16px',
          marginTop: '16px',
          flexShrink: 0,
        }}
      >
        <summary
          style={{
            padding: '10px 14px',
            fontSize: '12px',
            color: 'var(--text-muted)',
            cursor: 'pointer',
            fontWeight: 600,
            letterSpacing: '0.03em',
            userSelect: 'none',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
          }}
        >
          <Bot size={12} />
          SYSTEM PROMPT
        </summary>
        <div style={{ padding: '0 14px 12px' }}>
          <textarea
            value={systemPrompt}
            onChange={(e) => setSystemPrompt(e.target.value)}
            rows={3}
            style={{
              width: '100%',
              background: 'var(--bg-primary)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 'var(--radius-sm)',
              color: 'var(--text-primary)',
              fontSize: '13px',
              padding: '10px 12px',
              resize: 'vertical',
              fontFamily: 'var(--font-sans)',
              lineHeight: 1.5,
              boxSizing: 'border-box',
            }}
          />
        </div>
      </details>

      {/* ── Messages area ── */}
      <div
        ref={scrollAreaRef}
        onScroll={handleScroll}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '20px 4px 8px',
          position: 'relative',
          outline: isDragging ? '2px dashed var(--accent-primary)' : 'none',
          borderRadius: isDragging ? 'var(--radius-md)' : '0',
          transition: 'outline 0.15s',
        }}
      >
        {/* Empty state */}
        {messages.length === 0 && (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              height: '100%',
              gap: '16px',
              color: 'var(--text-muted)',
              paddingBottom: '60px',
            }}
          >
            <div
              style={{
                width: '72px',
                height: '72px',
                borderRadius: '50%',
                background: 'linear-gradient(135deg, var(--accent-primary), var(--accent-secondary))',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: 'var(--shadow-glow)',
              }}
            >
              <Sparkles size={32} color="white" />
            </div>
            <div style={{ textAlign: 'center' }}>
              <p style={{ fontSize: '16px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '6px' }}>
                Start a conversation
              </p>
              <p style={{ fontSize: '13px' }}>
                Type a message or drag &amp; drop images to analyze
              </p>
            </div>
            {/* Quick starters */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', justifyContent: 'center', marginTop: '8px' }}>
              {(activeProject
                ? [
                    `Review setting & style for "${activeProject.name}"`,
                    `Suggest SFX/audio details for scenes in "${activeProject.name}"`,
                    `Draft visual prompts for scenes in "${activeProject.name}"`,
                    `Brainstorm rising action / conflict for "${activeProject.name}"`,
                  ]
                : [
                    'Write a viral TikTok hook',
                    'Analyze this image for visual style',
                    'Generate 5 video concepts for Gen Z',
                    'Write a narration script',
                  ]
              ).map((prompt) => (
                <button
                  key={prompt}
                  onClick={() => setInput(prompt)}
                  style={{
                    padding: '8px 14px',
                    background: 'var(--bg-secondary)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: '99px',
                    color: 'var(--text-secondary)',
                    fontSize: '12px',
                    cursor: 'pointer',
                    transition: 'all 0.15s',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = 'var(--accent-primary)';
                    e.currentTarget.style.color = 'var(--accent-primary)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = 'var(--border-subtle)';
                    e.currentTarget.style.color = 'var(--text-secondary)';
                  }}
                >
                  {prompt}
                </button>
              ))}
            </div>

            {isDragging && (
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: 'rgba(124,58,237,0.08)',
                  borderRadius: 'var(--radius-md)',
                  fontSize: '16px',
                  fontWeight: 600,
                  color: 'var(--accent-primary)',
                  pointerEvents: 'none',
                }}
              >
                <ImagePlus size={32} style={{ marginRight: '12px' }} />
                Drop images here
              </div>
            )}
          </div>
        )}

        {/* Messages */}
        {messages.map((msg) => (
          <MessageBubble key={msg.id} msg={msg} onCopy={copyText} />
        ))}

        {/* Streaming typing indicator (only when streaming but last msg has empty content) */}
        {isStreaming && messages[messages.length - 1]?.role === 'assistant' && messages[messages.length - 1]?.content === '' && (
          <TypingIndicator />
        )}

        <div ref={bottomRef} />

        {/* Drag overlay */}
        {isDragging && messages.length > 0 && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: 'rgba(124,58,237,0.08)',
              borderRadius: 'var(--radius-md)',
              fontSize: '16px',
              fontWeight: 600,
              color: 'var(--accent-primary)',
              pointerEvents: 'none',
              border: '2px dashed var(--accent-primary)',
            }}
          >
            <ImagePlus size={32} style={{ marginRight: '12px' }} />
            Drop images to attach
          </div>
        )}
      </div>

      {/* ── Scroll-to-bottom button ── */}
      {showScrollBtn && (
        <button
          onClick={() => scrollToBottom()}
          style={{
            position: 'absolute',
            bottom: '140px',
            right: '32px',
            width: '36px',
            height: '36px',
            borderRadius: '50%',
            background: 'var(--accent-primary)',
            border: 'none',
            color: 'white',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            boxShadow: 'var(--shadow-lg)',
            zIndex: 10,
          }}
        >
          <ChevronDown size={18} />
        </button>
      )}

      {/* ── Image previews strip ── */}
      {images.length > 0 && (
        <div
          style={{
            display: 'flex',
            gap: '10px',
            flexWrap: 'wrap',
            padding: '10px 12px',
            background: 'var(--bg-secondary)',
            borderTop: '1px solid var(--border-subtle)',
            borderRadius: 'var(--radius-sm) var(--radius-sm) 0 0',
            flexShrink: 0,
          }}
        >
          {images.map((img) => (
            <div key={img.id} style={{ position: 'relative' }}>
              <img
                src={img.previewUrl}
                alt={img.name}
                style={{
                  width: '70px',
                  height: '70px',
                  objectFit: 'cover',
                  borderRadius: '8px',
                  border: '1px solid var(--border-subtle)',
                }}
              />
              <button
                onClick={() => removeImage(img.id)}
                style={{
                  position: 'absolute',
                  top: '-6px',
                  right: '-6px',
                  width: '20px',
                  height: '20px',
                  borderRadius: '50%',
                  background: '#ef4444',
                  border: 'none',
                  color: 'white',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <X size={10} />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* ── Input area ── */}
      <div
        style={{
          flexShrink: 0,
          background: 'var(--bg-secondary)',
          border: '1px solid var(--border-subtle)',
          borderRadius: images.length > 0 ? '0 0 var(--radius-md) var(--radius-md)' : 'var(--radius-md)',
          padding: '12px',
          display: 'flex',
          gap: '10px',
          alignItems: 'flex-end',
        }}
      >
        {/* Attach image button */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          style={{ display: 'none' }}
          onChange={handleFileInputChange}
        />
        <button
          onClick={() => fileInputRef.current?.click()}
          title="Attach image"
          style={{
            width: '38px',
            height: '38px',
            borderRadius: 'var(--radius-sm)',
            background: 'var(--bg-tertiary)',
            border: '1px solid var(--border-subtle)',
            color: images.length > 0 ? 'var(--accent-primary)' : 'var(--text-muted)',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
            transition: 'all 0.15s',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.borderColor = 'var(--accent-primary)';
            e.currentTarget.style.color = 'var(--accent-primary)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.borderColor = 'var(--border-subtle)';
            e.currentTarget.style.color = images.length > 0 ? 'var(--accent-primary)' : 'var(--text-muted)';
          }}
        >
          <Paperclip size={16} />
        </button>

        {/* Text input */}
        <textarea
          ref={textareaRef}
          className="chat-textarea"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Type a message… (Shift+Enter for new line)"
          rows={1}
          style={{
            flex: 1,
            background: 'transparent',
            border: 'none',
            color: 'var(--text-primary)',
            fontSize: '14px',
            lineHeight: '1.6',
            resize: 'none',
            fontFamily: 'var(--font-sans)',
            padding: '8px 4px',
            maxHeight: '160px',
            overflowY: 'auto',
          }}
        />

        {/* Send / Stop button */}
        {isStreaming ? (
          <button
            onClick={stopStreaming}
            style={{
              width: '38px',
              height: '38px',
              borderRadius: 'var(--radius-sm)',
              background: '#ef4444',
              border: 'none',
              color: 'white',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              transition: 'opacity 0.15s',
            }}
            title="Stop generation"
          >
            <X size={16} />
          </button>
        ) : (
          <button
            onClick={sendMessage}
            disabled={!input.trim() && images.length === 0}
            style={{
              width: '38px',
              height: '38px',
              borderRadius: 'var(--radius-sm)',
              background:
                !input.trim() && images.length === 0
                  ? 'var(--bg-tertiary)'
                  : 'linear-gradient(135deg, var(--accent-primary), #7c3aed)',
              border: 'none',
              color:
                !input.trim() && images.length === 0 ? 'var(--text-muted)' : 'white',
              cursor: !input.trim() && images.length === 0 ? 'not-allowed' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              boxShadow:
                !input.trim() && images.length === 0 ? 'none' : 'var(--shadow-glow)',
              transition: 'all 0.15s',
            }}
            title="Send (Enter)"
          >
            <Send size={16} />
          </button>
        )}
      </div>

      <p style={{ fontSize: '11px', color: 'var(--text-muted)', textAlign: 'center', marginTop: '8px', flexShrink: 0 }}>
        Enter to send · Shift+Enter for new line · Drag &amp; drop images to attach
      </p>
    </div>
  );
};

export default ChatPage;
