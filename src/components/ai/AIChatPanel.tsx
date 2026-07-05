import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useUIStore } from '../../store/useUIStore';
import { useAIStore } from '../../store/useAIStore';
import { Sparkles, Send, Trash2, X, Bot, User, RefreshCw } from 'lucide-react';
import { Button } from '../common/Button';
import ReactMarkdown from 'react-markdown';

export const AIChatPanel: React.FC = () => {
  const { copilotOpen, setCopilotOpen, activeProjectId } = useUIStore();
  const { messages, isStreaming, sendChatMessage, clearChatHistory, loadChatMessages } = useAIStore();
  const [inputValue, setInputValue] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Load chat messages when project changes
  useEffect(() => {
    if (activeProjectId) {
      loadChatMessages(activeProjectId);
    }
  }, [activeProjectId, loadChatMessages]);

  // Scroll to bottom when messages list changes
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isStreaming]);

  if (!activeProjectId) return null;

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const cleanText = inputValue.trim();
    if (!cleanText || isStreaming) return;

    setInputValue('');
    await sendChatMessage(activeProjectId, cleanText);
  };

  const handleQuickAction = async (text: string) => {
    if (isStreaming) return;
    await sendChatMessage(activeProjectId, text);
  };

  const quickActions = [
    { label: '✨ Improve scene settings', text: 'Help me detail the visual setting for my current scenes to make them feel more immersive.' },
    { label: '🎭 Add dramatic conflict', text: 'Suggest how I can make the rising action scene more tense and dramatic.' },
    { label: '🔊 Suggest SFX details', text: 'Draft realistic and creative sound effects (SFX) suggestions for all 6 storyboard scenes.' },
    { label: '🔀 Smooth transitions', text: 'Review the scenes and suggest transition triggers between each segment.' },
  ];

  return (
    <AnimatePresence>
      {copilotOpen && (
        <motion.div
          initial={{ x: '100%' }}
          animate={{ x: 0 }}
          exit={{ x: '100%' }}
          transition={{ duration: 0.25, ease: 'easeInOut' }}
          style={{
            position: 'fixed',
            right: 0,
            top: 'var(--header-height)',
            width: 'var(--chat-panel-width)',
            height: 'calc(100vh - var(--header-height) - 24px)', // Sub header and status bar
            backgroundColor: 'var(--bg-secondary)',
            borderLeft: '1px solid var(--border-subtle)',
            boxShadow: 'var(--shadow-lg)',
            display: 'flex',
            flexDirection: 'column',
            zIndex: 90,
          }}
        >
          {/* Header */}
          <div
            style={{
              padding: 'var(--space-md) var(--space-lg)',
              borderBottom: '1px solid var(--border-subtle)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              backgroundColor: 'rgba(22, 22, 31, 0.4)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-sm)' }}>
              <Sparkles size={16} style={{ color: 'var(--accent-primary)' }} />
              <h3 style={{ fontSize: 'var(--text-sm)', fontWeight: 600 }}>AI Creative Director</h3>
            </div>
            
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-sm)' }}>
              <button
                onClick={() => clearChatHistory(activeProjectId)}
                style={{
                  color: 'var(--text-muted)',
                  padding: '4px',
                  borderRadius: 'var(--radius-sm)',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = 'rgba(252, 92, 108, 0.08)';
                  e.currentTarget.style.color = 'var(--accent-danger)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = 'transparent';
                  e.currentTarget.style.color = 'var(--text-muted)';
                }}
                title="Clear conversation history"
              >
                <Trash2 size={14} />
              </button>
              
              <button
                onClick={() => setCopilotOpen(false)}
                style={{
                  color: 'var(--text-secondary)',
                  padding: '4px',
                  borderRadius: 'var(--radius-sm)',
                }}
                onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'var(--bg-hover)'}
                onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
              >
                <X size={16} />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div
            style={{
              flex: 1,
              overflowY: 'auto',
              padding: 'var(--space-lg)',
              display: 'flex',
              flexDirection: 'column',
              gap: 'var(--space-md)',
            }}
          >
            {messages.length === 0 ? (
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  height: '100%',
                  textAlign: 'center',
                  padding: 'var(--space-lg)',
                }}
              >
                <div
                  style={{
                    width: '40px',
                    height: '40px',
                    borderRadius: '50%',
                    backgroundColor: 'var(--accent-glow)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginBottom: 'var(--space-md)',
                    color: 'var(--accent-primary)',
                  }}
                >
                  <Sparkles size={20} />
                </div>
                <h4 style={{ fontSize: 'var(--text-sm)', marginBottom: 'var(--space-xs)' }}>AI Creative Copilot</h4>
                <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', marginBottom: 'var(--space-lg)' }}>
                  Ask me to design prompts, write scripts, or improve camera movements. I am fully aware of your project settings!
                </p>

                {/* Quick actions list */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-sm)', width: '100%' }}>
                  {quickActions.map((action, idx) => (
                    <button
                      key={idx}
                      onClick={() => handleQuickAction(action.text)}
                      style={{
                        padding: '10px var(--space-md)',
                        borderRadius: 'var(--radius-md)',
                        border: '1px solid var(--border-subtle)',
                        backgroundColor: 'var(--bg-card)',
                        textAlign: 'left',
                        fontSize: 'var(--text-xs)',
                        color: 'var(--text-secondary)',
                        cursor: 'pointer',
                        transition: 'all var(--duration-fast)',
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.backgroundColor = 'var(--bg-hover)';
                        e.currentTarget.style.borderColor = 'var(--border-accent)';
                        e.currentTarget.style.color = 'var(--text-primary)';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.backgroundColor = 'var(--bg-card)';
                        e.currentTarget.style.borderColor = 'var(--border-subtle)';
                        e.currentTarget.style.color = 'var(--text-secondary)';
                      }}
                    >
                      {action.label}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  style={{
                    display: 'flex',
                    gap: 'var(--space-sm)',
                    flexDirection: msg.sender === 'user' ? 'row-reverse' : 'row',
                  }}
                >
                  {/* Icon */}
                  <div
                    style={{
                      width: '28px',
                      height: '28px',
                      borderRadius: '50%',
                      backgroundColor: msg.sender === 'user' ? 'var(--bg-active)' : 'var(--accent-glow)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                      color: msg.sender === 'user' ? 'var(--text-secondary)' : 'var(--accent-primary)',
                    }}
                  >
                    {msg.sender === 'user' ? <User size={14} /> : <Bot size={14} />}
                  </div>

                  {/* Bubble */}
                  <div
                    style={{
                      maxWidth: '80%',
                      padding: '10px 14px',
                      borderRadius: 'var(--radius-md)',
                      fontSize: 'var(--text-sm)',
                      lineHeight: 1.5,
                      backgroundColor: msg.sender === 'user' ? 'var(--accent-primary)' : 'var(--bg-card)',
                      color: msg.sender === 'user' ? '#ffffff' : 'var(--text-primary)',
                      border: msg.sender === 'user' ? 'none' : '1px solid var(--border-subtle)',
                      overflowWrap: 'break-word',
                    }}
                  >
                    {msg.sender === 'user' ? (
                      <span style={{ whiteSpace: 'pre-wrap' }}>{msg.text}</span>
                    ) : (
                      <ReactMarkdown
                        components={{
                          p: ({ children }) => <p style={{ color: 'var(--text-primary)', fontSize: 'var(--text-sm)', margin: '0 0 8px 0' }}>{children}</p>,
                          li: ({ children }) => <li style={{ color: 'var(--text-primary)', fontSize: 'var(--text-sm)', margin: '0 0 4px 0' }}>{children}</li>,
                          code: ({ children }) => <code style={{ fontFamily: 'var(--font-mono)', fontSize: '12px', backgroundColor: 'var(--bg-active)', padding: '2px 4px', borderRadius: '4px' }}>{children}</code>,
                          pre: ({ children }) => <pre style={{ fontFamily: 'var(--font-mono)', fontSize: '12px', backgroundColor: 'var(--bg-active)', padding: 'var(--space-sm)', borderRadius: '6px', overflowX: 'auto', margin: '8px 0' }}>{children}</pre>,
                        }}
                      >
                        {msg.text}
                      </ReactMarkdown>
                    )}
                  </div>
                </div>
              ))
            )}
            
            {/* Streaming Indicator */}
            {isStreaming && messages[messages.length - 1]?.text === '' && (
              <div style={{ display: 'flex', gap: 'var(--space-sm)' }}>
                <div
                  style={{
                    width: '28px',
                    height: '28px',
                    borderRadius: '50%',
                    backgroundColor: 'var(--accent-glow)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'var(--accent-primary)',
                  }}
                >
                  <RefreshCw size={14} className="animate-spin" />
                </div>
                <div
                  style={{
                    backgroundColor: 'var(--bg-card)',
                    border: '1px solid var(--border-subtle)',
                    padding: '10px 14px',
                    borderRadius: 'var(--radius-md)',
                    color: 'var(--text-muted)',
                    fontSize: 'var(--text-xs)',
                  }}
                >
                  Thinking...
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input Form */}
          <form
            onSubmit={handleSend}
            style={{
              padding: 'var(--space-md) var(--space-lg)',
              borderTop: '1px solid var(--border-subtle)',
              backgroundColor: 'rgba(22, 22, 31, 0.4)',
              display: 'flex',
              gap: 'var(--space-sm)',
              alignItems: 'center',
            }}
          >
            <input
              type="text"
              placeholder={isStreaming ? 'Copilot is generating...' : 'Ask the Director...'}
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              disabled={isStreaming}
              style={{
                flex: 1,
                padding: '10px var(--space-md)',
                backgroundColor: 'var(--bg-tertiary)',
                border: '1px solid var(--border-default)',
                borderRadius: 'var(--radius-sm)',
                color: 'var(--text-primary)',
                fontSize: 'var(--text-sm)',
                outline: 'none',
              }}
              onFocus={(e) => e.target.style.borderColor = 'var(--accent-primary)'}
              onBlur={(e) => e.target.style.borderColor = 'var(--border-default)'}
            />
            <Button
              type="submit"
              variant="primary"
              disabled={!inputValue.trim() || isStreaming}
              style={{ padding: '10px' }}
            >
              <Send size={14} />
            </Button>
          </form>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
