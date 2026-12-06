'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { getSupabaseBrowserClient } from '@/lib/supabase/browserClient';

const QUICK_ACTIONS = [
  { label: 'How do I open an account?',       icon: 'fa-solid fa-user-plus' },
  { label: 'When will transfers be available?',icon: 'fa-solid fa-arrow-right-arrow-left' },
  { label: 'How do I update my profile?',     icon: 'fa-solid fa-user-pen' },
  { label: 'Speak to a human agent',          icon: 'fa-solid fa-headset' },
];

function Message({ msg }) {
  const isCustomer = msg.sender_type === 'customer';
  const isSystem   = msg.sender_type === 'system';
  const isAI       = msg.sender_type === 'ai';
  const isAgent    = msg.sender_type === 'agent';

  if (isSystem) {
    return (
      <div className="flex justify-center my-2">
        <span className="text-xs text-[#52657A] bg-[#F0F3F8] border border-[#e4e9f0] px-3 py-1.5 rounded-full">
          {msg.content}
        </span>
      </div>
    );
  }

  return (
    <div className={`flex gap-2.5 ${isCustomer ? 'justify-end' : 'justify-start'}`}>
      {!isCustomer && (
        <div className={`w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-bold flex-shrink-0 mt-auto ${
          isAI ? 'bg-[#071D36]' : 'bg-[#2687B4]'
        }`}>
          {isAI ? 'AI' : isAgent ? 'A' : 'S'}
        </div>
      )}
      <div className={`max-w-[78%] flex flex-col gap-1 ${isCustomer ? 'items-end' : 'items-start'}`}>
        {!isCustomer && (
          <span className="text-[10px] text-[#52657A] font-medium px-1">
            {isAI ? 'VELTRIX Assistant' : isAgent ? 'Support Agent' : 'System'}
          </span>
        )}
        <div className={`px-4 py-2.5 rounded-2xl text-sm leading-relaxed ${
          isCustomer
            ? 'bg-[#071D36] text-white rounded-tr-sm'
            : 'bg-white border border-[#e4e9f0] text-[#071D36] rounded-tl-sm shadow-sm'
        }`}>
          {msg.content}
        </div>
        <span className="text-[10px] text-[#a0aab4] px-1">
          {new Date(msg.created_at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
        </span>
      </div>
    </div>
  );
}

export default function SupportChat({ user }) {
  const [messages,       setMessages]       = useState([]);
  const [input,          setInput]          = useState('');
  const [loading,        setLoading]        = useState(false);
  const [initializing,   setInitializing]   = useState(true);
  const [conversationId, setConversationId] = useState(null);
  const [status,         setStatus]         = useState('open');
  const [handedOver,     setHandedOver]     = useState(false);
  const [error,          setError]          = useState('');
  const messagesEndRef = useRef(null);
  const channelRef     = useRef(null);
  const supabase       = getSupabaseBrowserClient();

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  useEffect(() => { scrollToBottom(); }, [messages, scrollToBottom]);

  // Get auth token for API calls
  const getToken = useCallback(async () => {
    if (!supabase) return null;
    const { data } = await supabase.auth.getSession();
    return data?.session?.access_token || null;
  }, [supabase]);

  // Initialize conversation
  useEffect(() => {
    if (!user) { setInitializing(false); return; }

    async function init() {
      try {
        const token = await getToken();
        if (!token) { setInitializing(false); return; }

        const res  = await fetch('/api/support/conversations', {
          method:  'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body:    JSON.stringify({ subject: 'Support Chat' }),
        });
        const data = await res.json();
        if (!data.conversation) throw new Error('No conversation returned');

        setConversationId(data.conversation.id);
        setStatus(data.conversation.status);
        setHandedOver(data.conversation.requires_human);

        // Load existing messages
        const msgRes  = await fetch(`/api/support/messages?conversationId=${data.conversation.id}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const msgData = await msgRes.json();
        setMessages(msgData.messages || []);
      } catch (err) {
        console.error('Support init error:', err);
      } finally {
        setInitializing(false);
      }
    }
    init();
  }, [user, getToken]);

  // Supabase Realtime subscription
  useEffect(() => {
    if (!conversationId || !supabase) return;

    const channel = supabase
      .channel(`support:${conversationId}`)
      .on(
        'postgres_changes',
        {
          event:  'INSERT',
          schema: 'public',
          table:  'support_messages',
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          const newMsg = payload.new;
          // Avoid duplicate messages the customer already sees
          setMessages(prev => {
            if (prev.find(m => m.id === newMsg.id)) return prev;
            return [...prev, newMsg];
          });
        }
      )
      .on(
        'postgres_changes',
        {
          event:  'UPDATE',
          schema: 'public',
          table:  'support_conversations',
          filter: `id=eq.${conversationId}`,
        },
        (payload) => {
          setStatus(payload.new.status);
          setHandedOver(payload.new.requires_human);
        }
      )
      .subscribe();

    channelRef.current = channel;
    return () => { supabase.removeChannel(channel); };
  }, [conversationId, supabase]);

  const sendMessage = useCallback(async (text) => {
    const content = (text || input).trim();
    if (!content || loading) return;
    setInput('');
    setError('');
    setLoading(true);

    // Optimistically add customer message
    const tempId = `temp-${Date.now()}`;
    const tempMsg = { id: tempId, sender_type: 'customer', content, created_at: new Date().toISOString() };
    setMessages(prev => [...prev, tempMsg]);

    try {
      const token = await getToken();
      if (!token) throw new Error('Not authenticated');

      if (handedOver) {
        // Human agent mode — just save the message
        await fetch('/api/support/messages', {
          method:  'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body:    JSON.stringify({ conversationId, content }),
        });
      } else {
        // AI mode — send through AI route
        const history = messages.slice(-10).map(m => ({ senderType: m.sender_type, content: m.content }));
        const res  = await fetch('/api/support/ai', {
          method:  'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body:    JSON.stringify({ message: content, conversationId, history }),
        });
        const data = await res.json();
        if (data.error) throw new Error(data.error);
        if (data.handover) setHandedOver(true);
      }

      // Remove temp message (realtime will add the real one)
      setMessages(prev => prev.filter(m => m.id !== tempId));
    } catch (err) {
      setError('Failed to send message. Please try again.');
      setMessages(prev => prev.filter(m => m.id !== tempId));
    } finally {
      setLoading(false);
    }
  }, [input, loading, handedOver, conversationId, messages, getToken]);

  const requestHuman = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getToken();
      await fetch('/api/support/handover', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body:    JSON.stringify({ conversationId }),
      });
      setHandedOver(true);
    } catch (err) {
      setError('Could not request agent. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [conversationId, getToken]);

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
  };

  if (initializing) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center space-y-3">
          <i className="fa-solid fa-spinner fa-spin text-[#2687B4] text-2xl" />
          <p className="text-sm text-[#52657A]">Starting support chat…</p>
        </div>
      </div>
    );
  }

  const isResolved = ['resolved', 'closed'].includes(status);

  return (
    <div className="flex flex-col h-full bg-white rounded-2xl border border-[#e4e9f0] overflow-hidden">

      {/* Chat header */}
      <div className="flex items-center gap-3 px-5 py-4 bg-[#071D36] border-b border-white/10 flex-shrink-0">
        <div className="w-9 h-9 rounded-xl bg-[#2687B4] flex items-center justify-center">
          <i className="fa-solid fa-comments text-white text-sm" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-white font-semibold text-sm">
            {handedOver ? 'Support Agent' : 'VELTRIX Assistant'}
          </p>
          <div className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-green-400" />
            <span className="text-white/50 text-xs">
              {handedOver ? 'Agent assigned — waiting for response' : 'AI Assistant · Available'}
            </span>
          </div>
        </div>
        {!handedOver && !isResolved && (
          <button
            onClick={requestHuman}
            disabled={loading}
            className="text-xs font-medium text-white/60 hover:text-white bg-white/10 hover:bg-white/20 px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5"
          >
            <i className="fa-solid fa-headset text-[10px]" />
            Human Agent
          </button>
        )}
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-5 py-5 space-y-4 bg-[#F8FAFC]">
        {messages.length === 0 && !isResolved && (
          <div className="text-center space-y-4 pt-6">
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[#071D36]">
              <i className="fa-solid fa-comments text-[#2687B4] text-xl" />
            </div>
            <div>
              <p className="font-semibold text-[#071D36] text-sm mb-1">Welcome to VELTRIX Support</p>
              <p className="text-xs text-[#52657A]">Ask me anything about your account or our services.</p>
            </div>
            {/* Quick actions */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-left max-w-sm mx-auto">
              {QUICK_ACTIONS.map((qa) => (
                <button
                  key={qa.label}
                  onClick={() => sendMessage(qa.label)}
                  className="flex items-start gap-2.5 bg-white border border-[#e4e9f0] hover:border-[#2687B4] hover:bg-[#DCECF7] rounded-xl p-3 text-xs font-medium text-[#071D36] transition-all text-left"
                >
                  <i className={`${qa.icon} text-[#2687B4] text-sm flex-shrink-0 mt-0.5`} />
                  {qa.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((msg) => <Message key={msg.id} msg={msg} />)}
        <div ref={messagesEndRef} />
      </div>

      {/* Error */}
      {error && (
        <div className="px-4 py-2 bg-red-50 border-t border-red-200 text-xs text-red-600 flex items-center gap-2">
          <i className="fa-solid fa-circle-exclamation" />
          {error}
        </div>
      )}

      {/* Input */}
      {isResolved ? (
        <div className="px-5 py-4 bg-green-50 border-t border-green-200 text-center">
          <p className="text-sm text-green-700 font-medium flex items-center justify-center gap-2">
            <i className="fa-solid fa-circle-check text-green-500" />
            This conversation has been resolved.
          </p>
        </div>
      ) : (
        <div className="flex items-end gap-3 px-4 py-3.5 border-t border-[#e4e9f0] bg-white flex-shrink-0">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={handedOver ? 'Message your agent…' : 'Ask the VELTRIX assistant…'}
            rows={1}
            className="flex-1 resize-none bg-[#F0F3F8] text-[#071D36] placeholder-[#a0aab4] text-sm px-4 py-2.5 rounded-xl border border-transparent focus:border-[#2687B4] focus:ring-1 focus:ring-[#DCECF7] outline-none transition-all max-h-28"
            style={{ lineHeight: '1.5' }}
          />
          <button
            onClick={() => sendMessage()}
            disabled={!input.trim() || loading}
            className="w-10 h-10 bg-[#071D36] hover:bg-[#102B48] disabled:opacity-40 disabled:cursor-not-allowed rounded-xl flex items-center justify-center transition-colors flex-shrink-0"
            aria-label="Send message"
          >
            {loading
              ? <i className="fa-solid fa-spinner fa-spin text-white text-sm" />
              : <i className="fa-solid fa-paper-plane text-white text-sm" />}
          </button>
        </div>
      )}
    </div>
  );
}
