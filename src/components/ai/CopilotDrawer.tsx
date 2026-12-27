import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import {
  Copy,
  ImagePlus,
  Maximize2,
  RotateCcw,
  Send,
  Settings2,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { GLOBAL_CHAT_SCOPE, useAIStore } from '../../store/useAIStore';
import { useProjectStore } from '../../store/useProjectStore';
import { useUIStore } from '../../store/useUIStore';
import {
  compressImageFile,
  extractImageFromClipboardEvent,
} from '../../utils/imageCompression';
import { Button } from '../common/Button';

interface CopilotViewProps {
  fullPage?: boolean;
  onClose?: () => void;
}

export const CopilotContent: React.FC<CopilotViewProps> = ({
  fullPage = false,
  onClose,
}) => {
  const navigate = useNavigate();
  const { activeProject } = useProjectStore();
  const { setCopilotOpen } = useUIStore();
  const {
    messages,
    isStreaming,
    includeProjectContext,
    systemPrompt,
    loadChatMessages,
    sendChatMessage,
    abortStreaming,
    clearChatHistory,
    setIncludeProjectContext,
    setSystemPrompt,
    resetSystemPrompt,
  } = useAIStore();

  const scope = activeProject?.id || GLOBAL_CHAT_SCOPE;
  const [input, setInput] = useState('');
  const [attachedImages, setAttachedImages] = useState<string[]>([]);
  const [showPromptConfig, setShowPromptConfig] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadChatMessages(scope);
  }, [scope, loadChatMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isStreaming]);

  const handleAttachFile = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      toast.error('Only image files are supported.');
      return;
    }
    try {
      const compressed = await compressImageFile(file, { maxDimension: 1024, quality: 0.8 });
      setAttachedImages((prev) => [...prev.slice(0, 2), compressed]);
    } catch {
      toast.error('Failed to attach image.');
    }
  };

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = input.trim();
    if ((!trimmed && attachedImages.length === 0) || isStreaming) return;
    const imgs = [...attachedImages];
    setInput('');
    setAttachedImages([]);
    await sendChatMessage(scope, trimmed || 'Describe and critique this image for a video scene.', imgs);
  };

  const copyMessage = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success('Copied reply.');
    } catch {
      toast.error('Copy failed.');
    }
  };

  const suggestions = activeProject
    ? [
        'Sharpen my Scene 1 hook for retention',
        'Check outfit continuity across all scenes',
        'Suggest stronger camera movement for the climax',
      ]
    : [
        'Pitch 3 viral 60-second short concepts',
        'Help write a vertical lighting prompt formula',
        'Break down a strong 6-scene story arc',
      ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
      {/* Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          padding: fullPage ? '14px 18px' : '11px 14px',
          borderBottom: '1px solid var(--border-subtle)',
          flexShrink: 0,
        }}
      >
        <div style={{ minWidth: 0 }}>
          <div
            className="font-display"
            style={{ fontWeight: 600, fontSize: '14.5px', color: 'var(--text-primary)' }}
          >
            AI Copilot
          </div>
          <div
            style={{
              fontSize: '11.5px',
              color: 'var(--text-muted)',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {activeProject && includeProjectContext
              ? `Context: ${activeProject.name}`
              : 'Global creative chat'}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowPromptConfig((v) => !v)}
            title="Context & system prompt"
            aria-label="Context and system prompt settings"
            style={{ padding: '6px' }}
          >
            <Settings2 size={15} />
          </Button>
          {messages.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                clearChatHistory(scope);
                toast.success('Chat cleared.');
              }}
              title="Clear thread"
              aria-label="Clear chat history"
              style={{ padding: '6px' }}
            >
              <Trash2 size={15} />
            </Button>
          )}
          {!fullPage && (
            <>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setCopilotOpen(false);
                  navigate('/chat');
                }}
                title="Expand to full page"
                aria-label="Expand Copilot to full page"
                style={{ padding: '6px' }}
              >
                <Maximize2 size={15} />
              </Button>
              {onClose && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={onClose}
                  aria-label="Close Copilot drawer"
                  style={{ padding: '6px' }}
                >
                  <X size={16} />
                </Button>
              )}
            </>
          )}
        </div>
      </div>

      {/* System Prompt / Context Config */}
      {showPromptConfig && (
        <div
          style={{
            padding: '12px 14px',
            backgroundColor: 'var(--bg-tertiary)',
            borderBottom: '1px solid var(--border-subtle)',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
            flexShrink: 0,
          }}
        >
          {activeProject && (
            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                fontSize: '12.5px',
                color: 'var(--text-primary)',
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={includeProjectContext}
                onChange={(e) => setIncludeProjectContext(e.target.checked)}
              />
              Include active project scenes & cast context
            </label>
          )}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
              <span className="bf-label" style={{ margin: 0 }}>System Prompt</span>
              <button
                type="button"
                onClick={resetSystemPrompt}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--accent-primary)',
                  fontSize: '11.5px',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                }}
              >
                <RotateCcw size={11} /> Reset
              </button>
            </div>
            <textarea
              className="bf-textarea"
              rows={3}
              value={systemPrompt}
              onChange={(e) => setSystemPrompt(e.target.value)}
              style={{ fontSize: '12px', minHeight: '64px' }}
            />
          </div>
        </div>
      )}

      {/* Messages */}
      <div
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: fullPage ? '18px' : '14px',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
          minHeight: 0,
        }}
      >
        {messages.length === 0 ? (
          <div style={{ margin: 'auto 0', textAlign: 'center', padding: '16px 8px' }}>
            <div
              className="font-display"
              style={{ fontSize: '15px', fontWeight: 600, marginBottom: '6px' }}
            >
              Ask your Creative Copilot
            </div>
            <p style={{ fontSize: '12.5px', color: 'var(--text-muted)', margin: '0 0 14px' }}>
              Paste screenshots, brainstorm hooks, or refine prompts without leaving your scene.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
              {suggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setInput(s)}
                  style={{
                    padding: '8px 11px',
                    borderRadius: '8px',
                    border: '1px solid var(--border-default)',
                    backgroundColor: 'var(--bg-card)',
                    color: 'var(--text-secondary)',
                    fontSize: '12.5px',
                    cursor: 'pointer',
                    textAlign: 'left',
                  }}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={
                msg.sender === 'user' ? 'chat-bubble-user' : 'chat-bubble-assistant'
              }
            >
              {msg.images && msg.images.length > 0 && (
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '8px' }}>
                  {msg.images.map((src, i) => (
                    <img
                      key={i}
                      src={src}
                      alt={`Attachment ${i + 1}`}
                      style={{
                        width: '72px',
                        height: '72px',
                        objectFit: 'cover',
                        borderRadius: '6px',
                        border: '1px solid var(--border-subtle)',
                      }}
                    />
                  ))}
                </div>
              )}

              {msg.sender === 'assistant' ? (
                <>
                  {msg.text ? (
                    <ReactMarkdown>{msg.text}</ReactMarkdown>
                  ) : (
                    <span style={{ color: 'var(--text-muted)', fontSize: '12.5px' }}>
                      Thinking…
                    </span>
                  )}
                  {msg.text && (
                    <div style={{ marginTop: '6px', display: 'flex', justifyContent: 'flex-end' }}>
                      <button
                        type="button"
                        onClick={() => copyMessage(msg.text)}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          color: 'var(--text-muted)',
                          fontSize: '11px',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                        }}
                      >
                        <Copy size={11} /> Copy
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <div style={{ whiteSpace: 'pre-wrap' }}>{msg.text}</div>
              )}
            </div>
          ))
        )}
        <div ref={bottomRef} />
      </div>

      {/* Composer */}
      <form
        onSubmit={handleSend}
        style={{
          padding: fullPage ? '14px 18px' : '11px 12px',
          borderTop: '1px solid var(--border-subtle)',
          backgroundColor: 'var(--bg-secondary)',
          display: 'flex',
          flexDirection: 'column',
          gap: '8px',
          flexShrink: 0,
        }}
      >
        {attachedImages.length > 0 && (
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {attachedImages.map((img, i) => (
              <div key={i} style={{ position: 'relative' }}>
                <img
                  src={img}
                  alt="Preview"
                  style={{
                    width: '54px',
                    height: '54px',
                    borderRadius: '6px',
                    objectFit: 'cover',
                    border: '1px solid var(--border-default)',
                  }}
                />
                <button
                  type="button"
                  onClick={() => setAttachedImages((prev) => prev.filter((_, idx) => idx !== i))}
                  aria-label="Remove attachment"
                  style={{
                    position: 'absolute',
                    top: '-5px',
                    right: '-5px',
                    width: '18px',
                    height: '18px',
                    borderRadius: '9999px',
                    border: 'none',
                    background: 'var(--accent-danger)',
                    color: '#fff',
                    fontSize: '10px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}

        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          style={{ display: 'none' }}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleAttachFile(f);
            e.target.value = '';
          }}
        />

        <div style={{ display: 'flex', alignItems: 'flex-end', gap: '8px' }}>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => fileRef.current?.click()}
            title="Attach image"
            aria-label="Attach image"
            style={{ padding: '9px', border: '1px solid var(--border-default)' }}
          >
            <ImagePlus size={16} />
          </Button>
          <textarea
            className="bf-textarea"
            rows={1}
            placeholder="Message Copilot… (Ctrl+V image)"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onPaste={(e) => {
              const file = extractImageFromClipboardEvent(e);
              if (file) {
                e.preventDefault();
                handleAttachFile(file);
              }
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            style={{ minHeight: '38px', maxHeight: '120px', resize: 'none', padding: '8px 11px' }}
          />
          {isStreaming ? (
            <Button
              variant="danger"
              size="sm"
              onClick={abortStreaming}
              icon={<Square size={13} />}
              style={{ height: '38px' }}
            >
              Stop
            </Button>
          ) : (
            <Button
              type="submit"
              variant="primary"
              size="sm"
              icon={<Send size={14} />}
              disabled={!input.trim() && attachedImages.length === 0}
              style={{ height: '38px' }}
            >
              Send
            </Button>
          )}
        </div>
      </form>
    </div>
  );
};

export const CopilotDrawer: React.FC = () => {
  const { setCopilotOpen } = useUIStore();
  return (
    <aside className="copilot-drawer" aria-label="AI Copilot">
      <CopilotContent onClose={() => setCopilotOpen(false)} />
    </aside>
  );
};
