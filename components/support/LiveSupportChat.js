'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import Image from 'next/image';
import { getSupabaseBrowserClient } from '@/lib/supabase/browserClient';

function formatTime(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  return d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

function formatDate(ts) {
  if (!ts) return '';
  const d   = new Date(ts);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) return 'Today';
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

export default function LiveSupportChat({ user }) {
  const [isOpen,          setIsOpen]          = useState(false);
  const [isMinimised,     setIsMinimised]      = useState(false);
  const [conversation,    setConversation]     = useState(null);
  const [messages,        setMessages]         = useState([]);
  const [input,           setInput]            = useState('');
  const [sending,         setSending]          = useState(false);
  const [loading,         setLoading]          = useState(false);
  const [error,           setError]            = useState('');
  const [unreadCount,     setUnreadCount]      = useState(0);
  const [subject,         setSubject]          = useState('');
  const [showNewConv,     setShowNewConv]       = useState(false);
  const messagesEndRef = useRef(null);
  const inputRef       = useRef(null);
  const channelRef     = useRef(null);
  const supabase       = getSupabaseBrowserClient();

  const scrollBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  useEffect(() => { if (isOpen && !isMinimised) scrollBottom(); }, [messages, isOpen, isMinimised, scrollBottom]);

  const getToken = useCallback(async () => {
    if (!supabase) return null;
    const { data } = await supabase.auth.getSession();
    return data?.session?.access_token || null;
  }, [supabase]);

  // Load existing open conversation on mount
  useEffect(() => {
    if (!user || !supabase) return;
    async function load() {
      const tok = await getToken();
      if (!tok) return;
      const r = await fetch('/api/support/conversations', { headers: { Authorization: `Bearer ${tok}` } });
      const d = await r.json();
      const convs = d.conversations || [];
      if (convs.length > 0) {
        setConversation(convs[0]);
        // Count unread
        const unread = convs.reduce((acc, c) => acc, 0);
        setUnreadCount(unread);
      } else {
        setShowNewConv(true);
      }
    }
    load();
  }, [user, supabase, getToken]);

  // Load messages when conversation is set
  const loadMessages = useCallback(async (convId) => {
    if (!convId) return;
    const tok = await getToken();
    if (!tok) return;
    const r = await fetch(`/api/support/messages?conversationId=${convId}`, { headers: { Authorization: `Bearer ${tok}` } });
    const d = await r.json();
    setMessages(d.messages || []);
  }, [getToken]);

  useEffect(() => {
    if (conversation?.id && isOpen) loadMessages(conversation.id);
  }, [conversation?.id, isOpen, loadMessages]);

  // Supabase Realtime — subscribe to new messages in this conversation
  useEffect(() => {
    if (!conversation?.id || !supabase) return;

    const channel = supabase
      .channel(`support-chat-${conversation.id}`)
      .on('postgres_changes', {
        event:  'INSERT',
        schema: 'public',
        table:  'support_messages',
        filter: `conversation_id=eq.${conversation.id}`,
      }, (payload) => {
        const newMsg = payload.new;
        setMessages(prev => {
          if (prev.find(m => m.id === newMsg.id)) return prev;
          return [...prev, newMsg];
        });
        // If panel is closed, increment unread for agent messages
        if ((!isOpen || isMinimised) && newMsg.sender_type === 'agent') {
          setUnreadCount(c => c + 1);
        }
      })
      .subscribe();

    channelRef.current = channel;
    return () => { supabase.removeChannel(channel); };
  }, [conversation?.id, supabase, isOpen, isMinimised]);

  const startConversation = async () => {
    setLoading(true);
    setError('');
    try {
      const tok = await getToken();
      const r   = await fetch('/api/support/conversations', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tok}` },
        body:    JSON.stringify({ subject: subject.trim() || 'Support Request' }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      setConversation(d.conversation);
      setShowNewConv(false);
      setMessages([]);
    } catch (e) {
      setError(e.message);
    }
    setLoading(false);
  };

  const sendMessage = async () => {
    if (!input.trim() || sending || !conversation) return;
    const content = input.trim();
    setInput('');
    setSending(true);
    setError('');

    // Optimistic update
    const tempId  = `temp-${Date.now()}`;
    const tempMsg = { id: tempId, sender_type: 'customer', content, created_at: new Date().toISOString() };
    setMessages(prev => [...prev, tempMsg]);

    try {
      const tok = await getToken();
      const r   = await fetch('/api/support/messages', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tok}` },
        body:    JSON.stringify({ conversationId: conversation.id, content }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      // Replace temp with real
      setMessages(prev => prev.map(m => m.id === tempId ? { ...d.message } : m));
    } catch (e) {
      setError('Failed to send. Please try again.');
      setMessages(prev => prev.filter(m => m.id !== tempId));
    }
    setSending(false);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
  };

  const handleOpen = () => {
    setIsOpen(true);
    setIsMinimised(false);
    setUnreadCount(0);
    setTimeout(() => inputRef.current?.focus(), 150);
  };

  const isClosed = conversation?.status === 'closed';

  return (
    <>
      {/* FAB */}
      {!isOpen && (
        <button
          onClick={handleOpen}
          className="fixed bottom-6 right-6 z-50 w-14 h-14 bg-[#14283D] hover:bg-[#263B50] rounded-full shadow-2xl flex items-center justify-center transition-colors"
          aria-label="Open support chat"
        >
          <i className="fa-solid fa-comments text-white text-xl" />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 w-5 h-5 bg-[#3B82A0] text-white text-[10px] font-bold rounded-full flex items-center justify-center border-2 border-white">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </button>
      )}

      {/* Chat panel */}
      {isOpen && (
        <div className={`fixed bottom-6 right-4 sm:right-6 z-50 w-[calc(100vw-2rem)] max-w-[380px] bg-white rounded-2xl shadow-2xl border border-[#e4e9f0] flex flex-col overflow-hidden transition-all ${isMinimised ? '' : 'h-[520px] max-h-[80vh]'}`}>

          {/* Header */}
          <div className="bg-[#14283D] px-4 py-3 flex items-center gap-3 flex-shrink-0">
            <div className="w-8 h-8 relative flex-shrink-0">
              <Image src="/Sorelo-logo.png" alt="SORELO" fill className="object-contain brightness-0 invert" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-white font-semibold text-sm leading-tight">SORELO Support</p>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-green-400" />
                <span className="text-white/60 text-xs">
                  {conversation ? `Conversation #${conversation.id.slice(0, 8)}` : 'Live Support'}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button onClick={() => setIsMinimised(v => !v)} className="w-7 h-7 rounded-lg flex items-center justify-center text-white/60 hover:text-white hover:bg-white/10 transition-colors" aria-label={isMinimised ? 'Expand' : 'Minimise'}>
                <i className={`fa-solid ${isMinimised ? 'fa-chevron-up' : 'fa-minus'} text-xs`} />
              </button>
              <button onClick={() => setIsOpen(false)} className="w-7 h-7 rounded-lg flex items-center justify-center text-white/60 hover:text-white hover:bg-white/10 transition-colors" aria-label="Close">
                <i className="fa-solid fa-xmark text-xs" />
              </button>
            </div>
          </div>

          {!isMinimised && (
            <>
              {/* New conversation form */}
              {showNewConv && !conversation && (
                <div className="flex-1 flex flex-col items-center justify-center px-6 py-8 text-center space-y-4">
                  <div className="w-14 h-14 rounded-2xl bg-[#F5F7FA] flex items-center justify-center">
                    <i className="fa-solid fa-comments text-[#3B82A0] text-2xl" />
                  </div>
                  <div>
                    <p className="font-semibold text-[#172536] mb-1">Start a conversation</p>
                    <p className="text-xs text-[#52657A]">Our support team typically replies within a few hours.</p>
                  </div>
                  <input
                    type="text"
                    value={subject}
                    onChange={e => setSubject(e.target.value)}
                    placeholder="What do you need help with?"
                    className="w-full text-sm border border-[#dce3ec] rounded-xl px-3.5 py-2.5 outline-none focus:border-[#3B82A0] text-[#172536] placeholder-[#a0aab4]"
                    onKeyDown={e => e.key === 'Enter' && startConversation()}
                  />
                  {error && <p className="text-xs text-red-600">{error}</p>}
                  <button onClick={startConversation} disabled={loading}
                    className="w-full flex items-center justify-center gap-2 bg-[#14283D] hover:bg-[#263B50] disabled:opacity-50 text-white font-semibold py-3 rounded-xl text-sm transition-colors">
                    {loading ? <><i className="fa-solid fa-spinner fa-spin text-xs" /> Starting…</> : 'Start Conversation'}
                  </button>
                </div>
              )}

              {/* Messages */}
              {conversation && (
                <>
                  <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-[#F5F7FA]">
                    {messages.length === 0 && (
                      <div className="text-center py-8 text-xs text-[#52657A]">
                        <i className="fa-solid fa-comments text-[#DCECF7] text-4xl mb-2 block" />
                        Send a message and our team will respond shortly.
                      </div>
                    )}
                    {messages.map((msg, i) => {
                      const isCustomer = msg.sender_type === 'customer';
                      const isSystem   = msg.sender_type === 'system' || msg.sender_type === 'ai';
                      const prevMsg    = messages[i - 1];
                      const showDate   = !prevMsg || formatDate(msg.created_at) !== formatDate(prevMsg.created_at);

                      return (
                        <div key={msg.id}>
                          {showDate && (
                            <div className="flex justify-center my-2">
                              <span className="text-[10px] text-[#52657A] bg-white border border-[#e4e9f0] px-2.5 py-0.5 rounded-full">{formatDate(msg.created_at)}</span>
                            </div>
                          )}
                          {isSystem ? (
                            <div className="flex justify-center">
                              <span className="text-[10px] text-[#52657A] bg-white border border-[#e4e9f0] px-3 py-1 rounded-full max-w-[80%] text-center">{msg.content}</span>
                            </div>
                          ) : (
                            <div className={`flex gap-2 ${isCustomer ? 'justify-end' : 'justify-start'}`}>
                              {!isCustomer && (
                                <div className="w-6 h-6 rounded-full bg-[#14283D] flex items-center justify-center flex-shrink-0 mt-auto text-white text-[9px] font-bold">S</div>
                              )}
                              <div className={`max-w-[78%] flex flex-col gap-0.5 ${isCustomer ? 'items-end' : 'items-start'}`}>
                                {!isCustomer && <span className="text-[9px] text-[#52657A] px-1">Support Team</span>}
                                <div className={`px-3.5 py-2.5 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap break-words ${
                                  isCustomer
                                    ? 'bg-[#14283D] text-white rounded-tr-sm'
                                    : 'bg-white border border-[#e4e9f0] text-[#172536] shadow-sm rounded-tl-sm'
                                }`}>
                                  {msg.content}
                                </div>
                                <span className="text-[9px] text-[#a0aab4] px-1">{formatTime(msg.created_at)}</span>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                    <div ref={messagesEndRef} />
                  </div>

                  {/* Error */}
                  {error && (
                    <div className="px-4 py-2 bg-red-50 border-t border-red-200 text-xs text-red-600 flex items-center gap-2 flex-shrink-0">
                      <i className="fa-solid fa-triangle-exclamation flex-shrink-0" />{error}
                    </div>
                  )}

                  {/* Closed banner */}
                  {isClosed ? (
                    <div className="px-4 py-3 bg-[#F5F7FA] border-t border-[#e4e9f0] text-xs text-[#52657A] text-center flex-shrink-0">
                      This conversation is closed.{' '}
                      <button onClick={() => { setConversation(null); setShowNewConv(true); setMessages([]); }} className="text-[#3B82A0] font-semibold hover:underline">
                        Start a new one
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-end gap-2 px-3 py-3 border-t border-[#e4e9f0] bg-white flex-shrink-0">
                      <textarea
                        ref={inputRef}
                        value={input}
                        onChange={e => { setInput(e.target.value); setError(''); }}
                        onKeyDown={handleKeyDown}
                        placeholder="Type a message… (Enter to send)"
                        rows={1}
                        className="flex-1 resize-none bg-[#F5F7FA] text-sm text-[#172536] placeholder-[#a0aab4] px-3.5 py-2.5 rounded-xl border border-transparent focus:border-[#3B82A0] outline-none transition-colors max-h-28"
                        style={{ lineHeight: '1.5' }}
                        disabled={sending}
                        maxLength={2000}
                      />
                      <button
                        onClick={sendMessage}
                        disabled={!input.trim() || sending}
                        className="w-9 h-9 bg-[#14283D] hover:bg-[#263B50] disabled:opacity-40 rounded-xl flex items-center justify-center transition-colors flex-shrink-0"
                        aria-label="Send"
                      >
                        {sending ? <i className="fa-solid fa-spinner fa-spin text-white text-sm" /> : <i className="fa-solid fa-paper-plane text-white text-sm" />}
                      </button>
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </div>
      )}
    </>
  );
}
