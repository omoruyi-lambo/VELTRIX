'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { getSupabaseBrowserClient } from '@/lib/supabase/browserClient';

const STATUS_TABS = [
  { key: 'all',     label: 'All' },
  { key: 'open',    label: 'Open' },
  { key: 'pending', label: 'Pending' },
  { key: 'active',  label: 'Active' },
  { key: 'closed',  label: 'Closed' },
];

function formatTime(ts) {
  if (!ts) return '';
  const d   = new Date(ts);
  const now = new Date();
  const diff = Math.floor((now - d) / 60000);
  if (diff < 1)    return 'Just now';
  if (diff < 60)   return `${diff}m ago`;
  if (diff < 1440) return `${Math.floor(diff / 60)}h ago`;
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

function statusBadge(s) {
  const map = {
    open:    'bg-green-50 text-green-700 border-green-200',
    pending: 'bg-amber-50 text-amber-700 border-amber-200',
    active:  'bg-blue-50 text-blue-700 border-blue-200',
    closed:  'bg-[#F5F7FA] text-[#52657A] border-[#e4e9f0]',
    waiting: 'bg-purple-50 text-purple-700 border-purple-200',
  };
  return map[s] || map.open;
}

export default function AdminSupportPage() {
  const [conversations, setConversations] = useState([]);
  const [selected,      setSelected]      = useState(null);
  const [messages,      setMessages]      = useState([]);
  const [reply,         setReply]         = useState('');
  const [sending,       setSending]       = useState(false);
  const [loading,       setLoading]       = useState(true);
  const [loadingMsgs,   setLoadingMsgs]   = useState(false);
  const [tab,           setTab]           = useState('all');
  const [search,        setSearch]        = useState('');
  const [profiles,      setProfiles]      = useState({});
  const [unreadTotal,   setUnreadTotal]   = useState(0);
  const messagesEndRef = useRef(null);
  const channelRef     = useRef(null);
  const supabase       = getSupabaseBrowserClient();

  const getToken = useCallback(async () => {
    if (!supabase) return null;
    const { data } = await supabase.auth.getSession();
    return data?.session?.access_token || null;
  }, [supabase]);

  // Load all conversations
  const loadConversations = useCallback(async () => {
    if (!supabase) return;
    const { data } = await supabase
      .from('support_conversations')
      .select('id, user_id, subject, status, last_message_at, created_at, ai_handled')
      .order('last_message_at', { ascending: false });

    const convs = data || [];
    setConversations(convs);
    setLoading(false);

    // Count unread
    const { count } = await supabase
      .from('support_messages')
      .select('id', { count: 'exact', head: true })
      .eq('unread_by_admin', true)
      .eq('sender_type', 'customer');
    setUnreadTotal(count || 0);

    // Load profiles for all unique user_ids
    const userIds = [...new Set(convs.map(c => c.user_id).filter(Boolean))];
    if (userIds.length > 0) {
      const { data: profs } = await supabase
        .from('profiles')
        .select('id, first_name, last_name')
        .in('id', userIds);
      const profMap = {};
      (profs || []).forEach(p => { profMap[p.id] = p; });
      setProfiles(profMap);
    }
  }, [supabase]);

  useEffect(() => { loadConversations(); }, [loadConversations]);

  // Realtime — new conversations and messages
  useEffect(() => {
    if (!supabase) return;

    const ch = supabase
      .channel('admin-support-inbox')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'support_conversations' },
        () => { loadConversations(); })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'support_messages' },
        (payload) => {
          const msg = payload.new;
          if (selected?.id === msg.conversation_id) {
            setMessages(prev => prev.find(m => m.id === msg.id) ? prev : [...prev, msg]);
          }
          if (msg.sender_type === 'customer' && msg.unread_by_admin) {
            setUnreadTotal(c => c + 1);
          }
          loadConversations();
        })
      .subscribe();

    return () => { supabase.removeChannel(ch); };
  }, [supabase, selected?.id, loadConversations]);

  // Load messages for selected conversation
  const loadMessages = useCallback(async (convId) => {
    if (!supabase || !convId) return;
    setLoadingMsgs(true);
    const { data } = await supabase
      .from('support_messages')
      .select('id, sender_id, sender_type, content, created_at, unread_by_admin, is_read')
      .eq('conversation_id', convId)
      .order('created_at', { ascending: true });
    setMessages(data || []);
    setLoadingMsgs(false);
    setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);

    // Mark as read
    const tok = await getToken();
    if (tok) {
      await fetch('/api/admin/support/reply', {
        method:  'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tok}` },
        body:    JSON.stringify({ conversationId: convId, action: 'mark_read' }),
      });
      setUnreadTotal(c => Math.max(0, c - 1));
    }
  }, [supabase, getToken]);

  useEffect(() => {
    if (selected?.id) loadMessages(selected.id);
  }, [selected?.id, loadMessages]);

  // Realtime for selected conversation messages
  useEffect(() => {
    if (!supabase || !selected?.id) return;
    const ch = supabase
      .channel(`admin-conv-${selected.id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'support_messages', filter: `conversation_id=eq.${selected.id}` },
        (payload) => {
          const msg = payload.new;
          setMessages(prev => prev.find(m => m.id === msg.id) ? prev : [...prev, msg]);
          setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
        })
      .subscribe();
    channelRef.current = ch;
    return () => { supabase.removeChannel(ch); };
  }, [supabase, selected?.id]);

  const sendReply = async () => {
    if (!reply.trim() || sending || !selected) return;
    const content = reply.trim();
    setReply('');
    setSending(true);

    // Optimistic
    const tempId  = `temp-${Date.now()}`;
    setMessages(prev => [...prev, { id: tempId, sender_type: 'agent', content, created_at: new Date().toISOString() }]);

    const tok = await getToken();
    const r   = await fetch('/api/admin/support/reply', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tok}` },
      body:    JSON.stringify({ conversationId: selected.id, message: content }),
    });
    const d = await r.json();
    if (!r.ok) {
      setMessages(prev => prev.filter(m => m.id !== tempId));
    } else {
      setMessages(prev => prev.map(m => m.id === tempId ? { ...m, id: d.messageId, created_at: d.createdAt } : m));
      loadConversations();
    }
    setSending(false);
  };

  const updateStatus = async (action) => {
    if (!selected) return;
    const tok = await getToken();
    await fetch('/api/admin/support/reply', {
      method:  'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tok}` },
      body:    JSON.stringify({ conversationId: selected.id, action }),
    });
    setSelected(prev => ({ ...prev, status: action === 'close' ? 'closed' : action === 'reopen' ? 'open' : 'pending' }));
    loadConversations();
  };

  const getName = (conv) => {
    const p = profiles[conv.user_id];
    if (p) return `${p.first_name || ''} ${p.last_name || ''}`.trim() || 'Customer';
    return 'Customer';
  };

  const filtered = conversations.filter(c => {
    if (tab !== 'all' && c.status !== tab) return false;
    if (!search.trim()) return true;
    const name = getName(c).toLowerCase();
    return name.includes(search.toLowerCase()) || c.subject?.toLowerCase().includes(search.toLowerCase()) || c.id.includes(search.toLowerCase());
  });

  const unreadConvs = conversations.filter(c => c.status !== 'closed');

  return (
    <div className="flex gap-5 h-full" style={{ maxHeight: 'calc(100vh - 56px)' }}>

      {/* Left — conversation list */}
      <div className="w-80 flex-shrink-0 bg-white rounded-2xl border border-[#e4e9f0] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3.5 border-b border-[#f0f3f8]">
          <div className="flex items-center justify-between mb-3">
            <p className="font-semibold text-[#172536] text-sm">Support Inbox</p>
            {unreadTotal > 0 && (
              <span className="text-[10px] font-bold bg-[#3B82A0] text-white px-2 py-0.5 rounded-full">{unreadTotal} unread</span>
            )}
          </div>
          <input
            type="text" value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Search conversations…"
            className="w-full text-xs border border-[#dce3ec] rounded-xl px-3 py-2 outline-none focus:border-[#3B82A0] text-[#172536] placeholder-[#a0aab4]"
          />
        </div>

        {/* Tabs */}
        <div className="flex border-b border-[#f0f3f8] overflow-x-auto scrollbar-hide">
          {STATUS_TABS.map(t => (
            <button key={t.key} onClick={() => setTab(t.key)}
              className={`flex-shrink-0 px-3.5 py-2.5 text-xs font-medium border-b-2 transition-all ${
                tab === t.key ? 'border-[#3B82A0] text-[#3B82A0]' : 'border-transparent text-[#52657A] hover:text-[#172536]'
              }`}>
              {t.label}
              {t.key === 'open' && unreadConvs.filter(c=>c.status==='open').length > 0 &&
                <span className="ml-1 text-[9px] bg-[#3B82A0] text-white px-1 py-0.5 rounded-full">{unreadConvs.filter(c=>c.status==='open').length}</span>}
            </button>
          ))}
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto divide-y divide-[#f0f3f8]">
          {loading ? (
            [...Array(5)].map((_,i) => (
              <div key={i} className="px-4 py-3.5 animate-pulse space-y-1.5">
                <div className="h-3.5 bg-[#F5F7FA] rounded w-2/3" />
                <div className="h-2.5 bg-[#F5F7FA] rounded w-1/2" />
              </div>
            ))
          ) : filtered.length === 0 ? (
            <div className="text-center py-10">
              <i className="fa-solid fa-inbox text-[#DCECF7] text-4xl mb-2" />
              <p className="text-xs text-[#52657A]">No conversations</p>
            </div>
          ) : (
            filtered.map(conv => {
              const name = getName(conv);
              const isSelected = selected?.id === conv.id;
              return (
                <button key={conv.id} onClick={() => setSelected(conv)}
                  className={`w-full text-left flex items-start gap-3 px-4 py-3.5 hover:bg-[#FAFCFF] transition-colors ${isSelected ? 'bg-[#E8F4F8] border-l-2 border-l-[#3B82A0]' : ''}`}>
                  <div className="w-8 h-8 rounded-full bg-[#14283D] flex items-center justify-center text-white text-xs font-bold flex-shrink-0 mt-0.5">
                    {name[0]?.toUpperCase() || 'C'}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-1 mb-0.5">
                      <p className="text-xs font-semibold text-[#172536] truncate">{name}</p>
                      <span className="text-[9px] text-[#a0aab4] flex-shrink-0">{formatTime(conv.last_message_at)}</span>
                    </div>
                    <p className="text-[10px] text-[#52657A] truncate">{conv.subject}</p>
                    <span className={`inline-block mt-1 text-[9px] font-semibold px-1.5 py-0.5 rounded-full border ${statusBadge(conv.status)}`}>{conv.status}</span>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Right — conversation detail */}
      <div className="flex-1 bg-white rounded-2xl border border-[#e4e9f0] flex flex-col overflow-hidden min-w-0">
        {!selected ? (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center space-y-3">
              <i className="fa-solid fa-comments text-[#DCECF7] text-5xl" />
              <p className="text-sm text-[#52657A]">Select a conversation</p>
            </div>
          </div>
        ) : (
          <>
            {/* Conv header */}
            <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-[#f0f3f8] bg-[#FAFCFF] flex-shrink-0">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#172536] truncate">{getName(selected)}</p>
                <p className="text-xs text-[#52657A] truncate">{selected.subject} · {selected.id.slice(0, 8)}…</p>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <span className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${statusBadge(selected.status)}`}>{selected.status}</span>
                {selected.status !== 'closed' && (
                  <button onClick={() => updateStatus('pending')}
                    className="text-xs font-medium text-[#52657A] hover:text-[#172536] border border-[#e4e9f0] hover:border-[#3B82A0] px-3 py-1.5 rounded-lg transition-colors">
                    Pending
                  </button>
                )}
                {selected.status === 'closed' ? (
                  <button onClick={() => updateStatus('reopen')}
                    className="text-xs font-semibold bg-green-50 text-green-700 border border-green-200 hover:bg-green-100 px-3 py-1.5 rounded-lg transition-colors">
                    Reopen
                  </button>
                ) : (
                  <button onClick={() => updateStatus('close')}
                    className="text-xs font-semibold bg-[#F5F7FA] text-[#52657A] border border-[#e4e9f0] hover:border-red-200 hover:text-red-600 px-3 py-1.5 rounded-lg transition-colors">
                    Close
                  </button>
                )}
              </div>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto px-5 py-5 space-y-3 bg-[#F5F7FA]">
              {loadingMsgs ? (
                <div className="flex justify-center py-8"><i className="fa-solid fa-spinner fa-spin text-[#3B82A0]" /></div>
              ) : messages.length === 0 ? (
                <div className="text-center py-10 text-xs text-[#52657A]">No messages yet.</div>
              ) : (
                messages.map(msg => {
                  const isAgent    = msg.sender_type === 'agent';
                  const isCustomer = msg.sender_type === 'customer';
                  const isSystem   = !isAgent && !isCustomer;

                  if (isSystem) return (
                    <div key={msg.id} className="flex justify-center">
                      <span className="text-[10px] text-[#52657A] bg-white border border-[#e4e9f0] px-3 py-1 rounded-full">{msg.content}</span>
                    </div>
                  );

                  return (
                    <div key={msg.id} className={`flex gap-2 ${isAgent ? 'justify-end' : 'justify-start'}`}>
                      {!isAgent && (
                        <div className="w-7 h-7 rounded-full bg-[#14283D] flex items-center justify-center text-white text-xs font-bold flex-shrink-0 mt-auto">
                          {getName(selected)[0]?.toUpperCase() || 'C'}
                        </div>
                      )}
                      <div className={`max-w-[75%] flex flex-col gap-0.5 ${isAgent ? 'items-end' : 'items-start'}`}>
                        {!isAgent && <span className="text-[9px] text-[#52657A] px-1">Customer</span>}
                        <div className={`px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed whitespace-pre-wrap break-words ${
                          isAgent
                            ? 'bg-[#14283D] text-white rounded-tr-sm'
                            : 'bg-white border border-[#e4e9f0] text-[#172536] shadow-sm rounded-tl-sm'
                        }`}>
                          {msg.content}
                        </div>
                        <span className="text-[9px] text-[#a0aab4] px-1">
                          {new Date(msg.created_at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                          {isAgent && <span className="ml-1 text-[#3B82A0]"> · You</span>}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Reply input */}
            {selected.status !== 'closed' ? (
              <div className="border-t border-[#f0f3f8] px-4 py-3 bg-white flex-shrink-0">
                <div className="flex items-end gap-2">
                  <textarea
                    value={reply}
                    onChange={e => setReply(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendReply(); } }}
                    placeholder="Reply to customer… (Enter to send, Shift+Enter for new line)"
                    rows={2}
                    className="flex-1 resize-none text-sm text-[#172536] placeholder-[#a0aab4] border border-[#dce3ec] rounded-xl px-3.5 py-2.5 outline-none focus:border-[#3B82A0] transition-colors bg-white"
                    disabled={sending}
                    maxLength={2000}
                  />
                  <button onClick={sendReply} disabled={!reply.trim() || sending}
                    className="w-10 h-10 bg-[#14283D] hover:bg-[#263B50] disabled:opacity-40 rounded-xl flex items-center justify-center transition-colors flex-shrink-0">
                    {sending ? <i className="fa-solid fa-spinner fa-spin text-white text-sm" /> : <i className="fa-solid fa-paper-plane text-white text-sm" />}
                  </button>
                </div>
              </div>
            ) : (
              <div className="px-5 py-3 bg-[#F5F7FA] border-t border-[#e4e9f0] text-xs text-[#52657A] text-center flex-shrink-0">
                Conversation closed. Click Reopen to continue.
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
