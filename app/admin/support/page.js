'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import { getSupabaseBrowserClient } from '@/lib/supabase/browserClient';

const STATUS_TABS = [
  { key: 'waiting',  label: 'Waiting',  icon: 'fa-solid fa-clock',         color: 'text-amber-600'  },
  { key: 'active',   label: 'Active',   icon: 'fa-solid fa-comments',       color: 'text-green-600'  },
  { key: 'open',     label: 'Open',     icon: 'fa-solid fa-envelope-open',  color: 'text-[#2687B4]'  },
  { key: 'resolved', label: 'Resolved', icon: 'fa-solid fa-circle-check',   color: 'text-[#52657A]'  },
];

function formatTime(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  const now = new Date();
  const diff = Math.floor((now - d) / 60000);
  if (diff < 1)  return 'Just now';
  if (diff < 60) return `${diff}m ago`;
  if (diff < 1440) return `${Math.floor(diff / 60)}h ago`;
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

function ConversationItem({ conv, selected, onSelect }) {
  const statusColor = {
    waiting:  'bg-amber-100 text-amber-700',
    active:   'bg-green-100 text-green-700',
    open:     'bg-blue-100 text-[#2687B4]',
    resolved: 'bg-[#F0F3F8] text-[#52657A]',
  }[conv.status] || 'bg-[#F0F3F8] text-[#52657A]';

  const name = conv.profiles
    ? `${conv.profiles.first_name || ''} ${conv.profiles.last_name || ''}`.trim() || 'Customer'
    : 'Customer';

  return (
    <button
      onClick={() => onSelect(conv)}
      className={`w-full text-left p-4 border-b border-[#f0f3f8] hover:bg-[#FAFCFF] transition-colors ${selected ? 'bg-[#DCECF7] border-l-2 border-l-[#2687B4]' : ''}`}
    >
      <div className="flex items-start justify-between gap-2 mb-1.5">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-full bg-[#071D36] flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
            {name[0]?.toUpperCase() || 'C'}
          </div>
          <span className="text-sm font-semibold text-[#071D36] truncate">{name}</span>
        </div>
        <span className="text-[10px] text-[#a0aab4] flex-shrink-0">{formatTime(conv.last_message_at)}</span>
      </div>
      <p className="text-xs text-[#52657A] truncate pl-9 mb-2">{conv.subject || 'Support Request'}</p>
      <div className="flex items-center gap-2 pl-9">
        <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${statusColor}`}>
          {conv.status}
        </span>
        {conv.requires_human && (
          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-700">
            Needs agent
          </span>
        )}
        {conv.priority !== 'normal' && (
          <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
            conv.priority === 'urgent' ? 'bg-red-100 text-red-700' : 'bg-orange-100 text-orange-700'
          }`}>
            {conv.priority}
          </span>
        )}
      </div>
    </button>
  );
}

function MessageBubble({ msg }) {
  const isCustomer = msg.sender_type === 'customer';
  const isSystem   = msg.sender_type === 'system';

  if (isSystem) {
    return (
      <div className="flex justify-center">
        <span className="text-[10px] text-[#52657A] bg-[#F0F3F8] border border-[#e4e9f0] px-3 py-1 rounded-full">{msg.content}</span>
      </div>
    );
  }

  return (
    <div className={`flex gap-2 ${isCustomer ? 'justify-end' : 'justify-start'}`}>
      {!isCustomer && (
        <div className={`w-6 h-6 rounded-full flex items-center justify-center text-white text-[10px] font-bold flex-shrink-0 mt-auto ${
          msg.sender_type === 'ai' ? 'bg-[#071D36]' : 'bg-[#2687B4]'
        }`}>
          {msg.sender_type === 'ai' ? 'AI' : 'A'}
        </div>
      )}
      <div className={`max-w-[75%]`}>
        {!isCustomer && (
          <p className="text-[9px] text-[#52657A] font-medium mb-0.5 px-1">
            {msg.sender_type === 'ai' ? 'AI Assistant' : msg.sender_type === 'agent' ? 'Agent' : 'System'}
          </p>
        )}
        <div className={`px-3.5 py-2 rounded-2xl text-xs leading-relaxed ${
          isCustomer
            ? 'bg-[#071D36] text-white rounded-tr-sm'
            : 'bg-white border border-[#e4e9f0] text-[#071D36] rounded-tl-sm'
        }`}>
          {msg.content}
        </div>
        <p className="text-[9px] text-[#a0aab4] mt-0.5 px-1">
          {new Date(msg.created_at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
        </p>
      </div>
    </div>
  );
}

export default function AgentSupportPage() {
  const [conversations, setConversations] = useState([]);
  const [activeTab,     setActiveTab]     = useState('waiting');
  const [selected,      setSelected]      = useState(null);
  const [messages,      setMessages]      = useState([]);
  const [reply,         setReply]         = useState('');
  const [sending,       setSending]       = useState(false);
  const [internalNote,  setInternalNote]  = useState('');
  const [savingNote,    setSavingNote]    = useState(false);
  const [search,        setSearch]        = useState('');
  const [agentId,       setAgentId]       = useState(null);
  const [agentUserId,   setAgentUserId]   = useState(null);
  const [loading,       setLoading]       = useState(true);
  const messagesEndRef = useRef(null);
  const supabase = getSupabaseBrowserClient();

  const scrollBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  useEffect(() => { scrollBottom(); }, [messages, scrollBottom]);

  const getToken = useCallback(async () => {
    if (!supabase) return null;
    const { data } = await supabase.auth.getSession();
    return data?.session?.access_token || null;
  }, [supabase]);

  // Load agent record
  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      const userId = data?.session?.user?.id;
      if (!userId) return;
      setAgentUserId(userId);
      supabase.from('support_agents').select('id').eq('user_id', userId).maybeSingle()
        .then(({ data: a }) => { if (a) setAgentId(a.id); });
    });
  }, [supabase]);

  // Load conversations
  const loadConversations = useCallback(async () => {
    if (!supabase) return;
    const { data } = await supabase
      .from('support_conversations')
      .select('*, profiles:user_id(first_name, last_name), support_agents:assigned_agent_id(display_name)')
      .order('last_message_at', { ascending: false });
    setConversations(data || []);
    setLoading(false);
  }, [supabase]);

  useEffect(() => { loadConversations(); }, [loadConversations]);

  // Realtime for conversations
  useEffect(() => {
    if (!supabase) return;
    const ch = supabase
      .channel('admin-conversations')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'support_conversations' }, loadConversations)
      .subscribe();
    return () => supabase.removeChannel(ch);
  }, [supabase, loadConversations]);

  // Load messages for selected conversation
  useEffect(() => {
    if (!selected || !supabase) return;
    supabase.from('support_messages')
      .select('*')
      .eq('conversation_id', selected.id)
      .order('created_at', { ascending: true })
      .then(({ data }) => setMessages(data || []));

    // Realtime for messages in selected conversation
    const ch = supabase
      .channel(`agent-msgs-${selected.id}`)
      .on('postgres_changes', {
        event: 'INSERT', schema: 'public', table: 'support_messages',
        filter: `conversation_id=eq.${selected.id}`,
      }, (payload) => {
        setMessages(prev => prev.find(m => m.id === payload.new.id) ? prev : [...prev, payload.new]);
      })
      .subscribe();
    return () => supabase.removeChannel(ch);
  }, [selected, supabase]);

  const handleAssign = async () => {
    if (!selected || !agentId || !agentUserId) return;
    const token = await getToken();
    await fetch('/api/admin/support/assign', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body:    JSON.stringify({ conversationId: selected.id, agentId, assignedBy: agentUserId }),
    });
    loadConversations();
  };

  const handleReply = async () => {
    if (!reply.trim() || !selected || sending) return;
    setSending(true);
    const content = reply.trim();
    setReply('');

    if (!supabase) return;
    await supabase.from('support_messages').insert({
      conversation_id: selected.id,
      sender_id:       agentUserId,
      sender_type:     'agent',
      content,
    });
    await supabase.from('support_conversations')
      .update({ last_message_at: new Date().toISOString(), status: 'active' })
      .eq('id', selected.id);
    setSending(false);
  };

  const handleResolve = async () => {
    if (!selected) return;
    const token = await getToken();
    await supabase.from('support_conversations')
      .update({ status: 'resolved', resolved_at: new Date().toISOString() })
      .eq('id', selected.id);
    await supabase.from('support_messages').insert({
      conversation_id: selected.id,
      sender_type:     'system',
      content:         'This conversation has been marked as resolved. Thank you for contacting VELTRIX Support.',
      metadata:        { type: 'resolved' },
    });
    setSelected(prev => ({ ...prev, status: 'resolved' }));
    loadConversations();
  };

  const handleSaveNote = async () => {
    if (!internalNote.trim() || !selected || !agentId || savingNote) return;
    setSavingNote(true);
    await supabase.from('support_internal_notes').insert({
      conversation_id: selected.id,
      agent_id:        agentId,
      content:         internalNote.trim(),
    });
    setInternalNote('');
    setSavingNote(false);
  };

  const filtered = conversations.filter(c => {
    if (activeTab !== 'all' && c.status !== activeTab) return false;
    if (!search.trim()) return true;
    const name = `${c.profiles?.first_name || ''} ${c.profiles?.last_name || ''}`.toLowerCase();
    return name.includes(search.toLowerCase()) || c.subject?.toLowerCase().includes(search.toLowerCase());
  });

  const counts = STATUS_TABS.reduce((acc, t) => {
    acc[t.key] = conversations.filter(c => c.status === t.key).length;
    return acc;
  }, {});

  return (
    <div className="flex h-full gap-5" style={{ maxHeight: 'calc(100vh - 56px)' }}>

      {/* ── LEFT: Conversation list ── */}
      <div className="w-80 flex-shrink-0 bg-white rounded-2xl border border-[#e4e9f0] flex flex-col overflow-hidden">

        {/* Search */}
        <div className="p-3 border-b border-[#f0f3f8]">
          <div className="relative">
            <i className="fa-solid fa-magnifying-glass absolute left-3 top-1/2 -translate-y-1/2 text-[#a0aab4] text-xs" />
            <input
              type="text" value={search} onChange={e => setSearch(e.target.value)}
              placeholder="Search conversations…"
              className="w-full pl-8 pr-3 py-2 text-xs border border-[#dce3ec] rounded-xl outline-none focus:border-[#2687B4] text-[#071D36] placeholder-[#a0aab4]"
            />
          </div>
        </div>

        {/* Status tabs */}
        <div className="flex overflow-x-auto border-b border-[#f0f3f8] scrollbar-hide">
          {STATUS_TABS.map(tab => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`flex-shrink-0 flex items-center gap-1.5 px-3 py-2.5 text-xs font-medium border-b-2 transition-all ${
                activeTab === tab.key
                  ? 'border-[#2687B4] text-[#2687B4]'
                  : 'border-transparent text-[#52657A] hover:text-[#071D36]'
              }`}
            >
              <i className={`${tab.icon} text-[9px]`} />
              {tab.label}
              {counts[tab.key] > 0 && (
                <span className="bg-[#DCECF7] text-[#2687B4] text-[9px] font-bold w-4 h-4 rounded-full flex items-center justify-center">
                  {counts[tab.key] > 9 ? '9+' : counts[tab.key]}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <i className="fa-solid fa-spinner fa-spin text-[#2687B4]" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-12 px-4">
              <i className="fa-solid fa-inbox text-[#DCECF7] text-3xl mb-3" />
              <p className="text-xs text-[#52657A]">No conversations in this category.</p>
            </div>
          ) : (
            filtered.map(conv => (
              <ConversationItem
                key={conv.id}
                conv={conv}
                selected={selected?.id === conv.id}
                onSelect={setSelected}
              />
            ))
          )}
        </div>
      </div>

      {/* ── RIGHT: Conversation detail ── */}
      <div className="flex-1 flex flex-col bg-white rounded-2xl border border-[#e4e9f0] overflow-hidden min-w-0">
        {!selected ? (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center space-y-3">
              <i className="fa-solid fa-comments text-[#DCECF7] text-5xl" />
              <p className="text-sm text-[#52657A]">Select a conversation to view</p>
            </div>
          </div>
        ) : (
          <>
            {/* Conversation header */}
            <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-[#f0f3f8] bg-[#FAFCFF] flex-shrink-0">
              <div className="min-w-0">
                <p className="font-semibold text-[#071D36] text-sm truncate">
                  {`${selected.profiles?.first_name || ''} ${selected.profiles?.last_name || ''}`.trim() || 'Customer'}
                </p>
                <p className="text-xs text-[#52657A] truncate">{selected.subject}</p>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                {!selected.assigned_agent_id && (
                  <button onClick={handleAssign}
                    className="text-xs font-semibold bg-[#2687B4] hover:bg-[#1f6fa0] text-white px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5">
                    <i className="fa-solid fa-user-check text-[9px]" /> Assign to me
                  </button>
                )}
                {selected.status !== 'resolved' && (
                  <button onClick={handleResolve}
                    className="text-xs font-semibold bg-green-50 hover:bg-green-100 text-green-700 border border-green-200 px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5">
                    <i className="fa-solid fa-circle-check text-[9px]" /> Resolve
                  </button>
                )}
                <span className={`text-[10px] font-semibold px-2.5 py-1 rounded-full ${
                  selected.status === 'waiting'  ? 'bg-amber-100 text-amber-700' :
                  selected.status === 'active'   ? 'bg-green-100 text-green-700' :
                  selected.status === 'resolved' ? 'bg-[#F0F3F8] text-[#52657A]' :
                  'bg-blue-100 text-[#2687B4]'
                }`}>{selected.status}</span>
              </div>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto px-5 py-5 space-y-3 bg-[#F8FAFC]">
              {messages.length === 0 ? (
                <div className="text-center py-10 text-xs text-[#52657A]">No messages yet.</div>
              ) : (
                messages.map(msg => <MessageBubble key={msg.id} msg={msg} />)
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Reply + Internal Note tabs */}
            {selected.status !== 'resolved' && (
              <div className="border-t border-[#f0f3f8] flex-shrink-0">
                {/* Reply area */}
                <div className="p-4 border-b border-[#f0f3f8]">
                  <p className="text-xs font-semibold text-[#071D36] mb-2 flex items-center gap-1.5">
                    <i className="fa-solid fa-reply text-[#2687B4] text-[10px]" />
                    Reply to customer
                  </p>
                  <textarea
                    value={reply}
                    onChange={e => setReply(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter' && e.ctrlKey) handleReply(); }}
                    placeholder="Type your reply… (Ctrl+Enter to send)"
                    rows={3}
                    className="w-full text-xs text-[#071D36] placeholder-[#a0aab4] border border-[#dce3ec] rounded-xl px-3.5 py-2.5 outline-none focus:border-[#2687B4] resize-none bg-white"
                  />
                  <div className="flex justify-end mt-2">
                    <button
                      onClick={handleReply}
                      disabled={!reply.trim() || sending}
                      className="flex items-center gap-1.5 bg-[#071D36] hover:bg-[#102B48] disabled:opacity-40 text-white text-xs font-semibold px-4 py-2 rounded-lg transition-colors"
                    >
                      {sending ? <><i className="fa-solid fa-spinner fa-spin" /> Sending…</> : <><i className="fa-solid fa-paper-plane" /> Send Reply</>}
                    </button>
                  </div>
                </div>

                {/* Internal note */}
                <div className="p-4">
                  <p className="text-xs font-semibold text-amber-700 mb-2 flex items-center gap-1.5">
                    <i className="fa-solid fa-lock text-amber-500 text-[10px]" />
                    Internal note (not visible to customer)
                  </p>
                  <textarea
                    value={internalNote}
                    onChange={e => setInternalNote(e.target.value)}
                    placeholder="Add a private internal note…"
                    rows={2}
                    className="w-full text-xs text-[#071D36] placeholder-[#a0aab4] border border-amber-200 bg-amber-50 rounded-xl px-3.5 py-2.5 outline-none focus:border-amber-400 resize-none"
                  />
                  <div className="flex justify-end mt-2">
                    <button
                      onClick={handleSaveNote}
                      disabled={!internalNote.trim() || savingNote}
                      className="flex items-center gap-1.5 bg-amber-100 hover:bg-amber-200 disabled:opacity-40 text-amber-800 text-xs font-semibold px-4 py-2 rounded-lg transition-colors border border-amber-200"
                    >
                      {savingNote ? <><i className="fa-solid fa-spinner fa-spin" /> Saving…</> : <><i className="fa-solid fa-floppy-disk" /> Save Note</>}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
