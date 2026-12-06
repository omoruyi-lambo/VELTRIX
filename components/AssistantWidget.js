'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import Image from 'next/image';
import { getSupabaseBrowserClient } from '@/lib/supabase/browserClient';

const QUICK_ACTIONS = [
  { label: 'How do I open an account?',     icon: 'fa-solid fa-user-plus' },
  { label: 'How do transfers work?',         icon: 'fa-solid fa-arrow-right-arrow-left' },
  { label: 'What currencies do you support?',icon: 'fa-solid fa-coins' },
  { label: 'Speak to a human agent',         icon: 'fa-solid fa-headset' },
];

function formatTime(ts) {
  return new Date(ts).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

export default function AssistantWidget() {
  const [isOpen,        setIsOpen]        = useState(false);
  const [isMinimised,   setIsMinimised]   = useState(false);
  const [messages,      setMessages]      = useState([]);
  const [input,         setInput]         = useState('');
  const [loading,       setLoading]       = useState(false);
  const [convId,        setConvId]        = useState(null);
  const [isTyping,      setIsTyping]      = useState(false);
  const [error,         setError]         = useState('');
  const messagesEndRef = useRef(null);
  const inputRef       = useRef(null);

  const scrollBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  useEffect(() => {
    if (isOpen && !isMinimised) scrollBottom();
  }, [messages, isOpen, isMinimised, scrollBottom]);

  useEffect(() => {
    if (isOpen && !isMinimised && messages.length === 0) {
      // Add welcome message
      setMessages([{
        id:          'welcome',
        from:        'bot',
        text:        'Hello! I\'m the VELTRIX Assistant. How can I help you today?',
        created_at:  new Date().toISOString(),
      }]);
    }
  }, [isOpen, isMinimised, messages.length]);

  useEffect(() => {
    if (isOpen && !isMinimised && inputRef.current) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [isOpen, isMinimised]);

  const getToken = useCallback(async () => {
    const sb = getSupabaseBrowserClient();
    if (!sb) return null;
    const { data } = await sb.auth.getSession();
    return data?.session?.access_token || null;
  }, []);

  const sendMessage = useCallback(async (text) => {
    const content = (text || input).trim();
    if (!content || loading) return;
    setInput('');
    setError('');
    setLoading(true);

    const userMsg = { id: `u-${Date.now()}`, from: 'user', text: content, created_at: new Date().toISOString() };
    setMessages(prev => [...prev, userMsg]);
    setIsTyping(true);

    try {
      const token = await getToken();

      // Build history from current messages
      const history = messages
        .filter(m => m.id !== 'welcome')
        .slice(-10)
        .map(m => ({ senderType: m.from === 'user' ? 'customer' : 'ai', content: m.text }));

      const res  = await fetch('/api/support/ai', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body:    JSON.stringify({ message: content, conversationId: convId || undefined, history }),
      });
      const data = await res.json();

      if (res.status === 429) {
        setError('Too many messages. Please wait a moment.');
        return;
      }
      if (!res.ok || data.error) {
        setMessages(prev => [...prev, {
          id: `e-${Date.now()}`, from: 'bot',
          text: data.error || 'Something went wrong. Please try again.',
          created_at: new Date().toISOString(), isError: true,
        }]);
        return;
      }

      if (data.conversationId && !convId) setConvId(data.conversationId);

      setMessages(prev => [...prev, {
        id:         data.messageId || `b-${Date.now()}`,
        from:       'bot',
        text:       data.reply,
        created_at: new Date().toISOString(),
        handover:   data.handover,
      }]);
    } catch {
      setMessages(prev => [...prev, {
        id: `e-${Date.now()}`, from: 'bot',
        text: 'Unable to connect. Please check your connection and try again.',
        created_at: new Date().toISOString(), isError: true,
      }]);
    } finally {
      setLoading(false);
      setIsTyping(false);
    }
  }, [input, loading, convId, messages, getToken]);

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
  };

  const handleOpen = () => { setIsOpen(true); setIsMinimised(false); };
  const handleClose = () => { setIsOpen(false); };

  return (
    <>
      {/* FAB — shown when closed */}
      {!isOpen && (
        <button
          onClick={handleOpen}
          className="fixed bottom-6 right-6 z-50 w-14 h-14 bg-[#071D36] rounded-full shadow-2xl flex items-center justify-center hover:bg-[#102B48] transition-colors group"
          aria-label="Open VELTRIX Assistant"
        >
          <i className="fa-solid fa-comments text-white text-xl group-hover:scale-110 transition-transform" />
          <span className="absolute -top-1 -right-1 w-4 h-4 bg-green-400 rounded-full border-2 border-white" aria-hidden="true" />
        </button>
      )}

      {/* Widget */}
      {isOpen && (
        <div
          className={`fixed z-50 shadow-2xl rounded-2xl overflow-hidden flex flex-col assistant-enter
            bottom-6 right-4 sm:right-6
            w-[calc(100vw-2rem)] max-w-[360px]
            ${isMinimised ? 'h-auto' : 'h-[520px] max-h-[85vh]'}
          `}
          style={{ border: '1px solid rgba(7,29,54,0.15)' }}
          role="dialog"
          aria-label="VELTRIX Assistant"
        >
          {/* Header */}
          <div className="bg-[#071D36] px-4 py-3 flex items-center gap-3 flex-shrink-0">
            <div className="w-8 h-8 flex-shrink-0 relative">
              <Image src="/veltrix-logo.png" alt="VELTRIX" width={32} height={32} className="object-contain brightness-0 invert" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-white font-semibold text-sm leading-tight">VELTRIX Assistant</p>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-green-400" />
                <span className="text-green-400 text-xs font-medium">AI · Online</span>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button onClick={() => setIsMinimised(v => !v)}
                className="w-7 h-7 rounded-lg flex items-center justify-center text-white/60 hover:text-white hover:bg-white/10 transition-colors"
                aria-label={isMinimised ? 'Expand' : 'Minimise'}>
                <i className={`fa-solid ${isMinimised ? 'fa-chevron-up' : 'fa-minus'} text-xs`} />
              </button>
              <button onClick={handleClose}
                className="w-7 h-7 rounded-lg flex items-center justify-center text-white/60 hover:text-white hover:bg-white/10 transition-colors"
                aria-label="Close">
                <i className="fa-solid fa-xmark text-xs" />
              </button>
            </div>
          </div>

          {!isMinimised && (
            <>
              {/* Messages */}
              <div className="flex-1 overflow-y-auto bg-[#F8FAFC] px-4 py-4 space-y-3">
                {messages.map(msg => (
                  <div key={msg.id} className={`flex gap-2 ${msg.from === 'user' ? 'justify-end' : 'justify-start'}`}>
                    {msg.from === 'bot' && (
                      <div className="w-7 h-7 bg-[#071D36] rounded-full flex items-center justify-center flex-shrink-0 mt-auto overflow-hidden">
                        <Image src="/veltrix-logo.png" alt="" width={18} height={18} className="object-contain brightness-0 invert" />
                      </div>
                    )}
                    <div className={`max-w-[80%] flex flex-col gap-0.5 ${msg.from === 'user' ? 'items-end' : 'items-start'}`}>
                      <div className={`px-3.5 py-2.5 rounded-2xl text-sm leading-relaxed ${
                        msg.from === 'user'
                          ? 'bg-[#071D36] text-white rounded-tr-sm'
                          : msg.isError
                          ? 'bg-red-50 border border-red-200 text-red-700 rounded-tl-sm'
                          : 'bg-white border border-[#e4e9f0] text-[#071D36] shadow-sm rounded-tl-sm'
                      }`}>
                        {msg.text}
                      </div>
                      <span className="text-[9px] text-[#a0aab4] px-1">{formatTime(msg.created_at)}</span>
                    </div>
                  </div>
                ))}

                {/* Typing indicator */}
                {isTyping && (
                  <div className="flex gap-2 justify-start">
                    <div className="w-7 h-7 bg-[#071D36] rounded-full flex items-center justify-center flex-shrink-0 overflow-hidden">
                      <Image src="/veltrix-logo.png" alt="" width={18} height={18} className="object-contain brightness-0 invert" />
                    </div>
                    <div className="bg-white border border-[#e4e9f0] rounded-2xl rounded-tl-sm px-4 py-3 shadow-sm">
                      <div className="flex items-center gap-1">
                        {[0,1,2].map(i => (
                          <span key={i} className="w-1.5 h-1.5 bg-[#2687B4] rounded-full animate-bounce" style={{ animationDelay:`${i*0.15}s` }} />
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* Quick actions — only when no conversation */}
                {messages.length <= 1 && !loading && (
                  <div className="space-y-2 pt-2">
                    <p className="text-xs text-[#a0aab4] text-center">Suggested questions</p>
                    {QUICK_ACTIONS.map(qa => (
                      <button key={qa.label} onClick={() => sendMessage(qa.label)}
                        className="w-full flex items-center gap-2.5 bg-white border border-[#e4e9f0] hover:border-[#2687B4] hover:bg-[#DCECF7] rounded-xl p-3 text-xs font-medium text-[#071D36] transition-all text-left">
                        <i className={`${qa.icon} text-[#2687B4] flex-shrink-0`} />
                        {qa.label}
                      </button>
                    ))}
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>

              {/* Error banner */}
              {error && (
                <div className="px-4 py-2 bg-amber-50 border-t border-amber-200 text-xs text-amber-700 flex items-center gap-2">
                  <i className="fa-solid fa-triangle-exclamation flex-shrink-0" />{error}
                </div>
              )}

              {/* Input */}
              <div className="bg-white border-t border-[#e4e9f0] px-3 py-3 flex items-center gap-2 flex-shrink-0">
                <input
                  ref={inputRef}
                  type="text"
                  value={input}
                  onChange={e => { setInput(e.target.value); setError(''); }}
                  onKeyDown={handleKeyDown}
                  placeholder="Ask the VELTRIX assistant…"
                  disabled={loading}
                  className="flex-1 bg-[#F0F3F8] text-[#071D36] placeholder-[#a0aab4] text-sm px-3.5 py-2.5 rounded-xl outline-none border border-transparent focus:border-[#2687B4] transition-colors disabled:opacity-50"
                  aria-label="Message"
                  maxLength={1000}
                />
                <button
                  onClick={() => sendMessage()}
                  disabled={!input.trim() || loading}
                  className="w-9 h-9 bg-[#071D36] hover:bg-[#102B48] disabled:opacity-40 disabled:cursor-not-allowed rounded-xl flex items-center justify-center transition-colors flex-shrink-0"
                  aria-label="Send"
                >
                  {loading
                    ? <i className="fa-solid fa-spinner fa-spin text-white text-sm" />
                    : <i className="fa-solid fa-paper-plane text-white text-sm" />}
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </>
  );
}
