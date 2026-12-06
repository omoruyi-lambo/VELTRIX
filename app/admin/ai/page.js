'use client';

import { useState, useEffect, useCallback } from 'react';
import { getSupabaseBrowserClient } from '@/lib/supabase/browserClient';

const DEFAULT_FALLBACK = 'Our AI assistant is currently unavailable. Please email support@veltrix.com or click "Human Agent" for immediate help.';
const DEFAULT_INSTRUCTIONS = 'Answer questions about VELTRIX services professionally. Escalate fraud, security or complex account issues to a human agent.';

export default function AdminAIPage() {
  const [stats,          setStats]          = useState(null);
  const [conversations,  setConversations]  = useState([]);
  const [loading,        setLoading]        = useState(true);
  const [settings,       setSettings]       = useState({ enabled: true, fallbackMessage: DEFAULT_FALLBACK, customInstructions: DEFAULT_INSTRUCTIONS });
  const [saving,         setSaving]         = useState(false);
  const [saved,          setSaved]          = useState(false);
  const [selectedConv,   setSelectedConv]   = useState(null);
  const [convMessages,   setConvMessages]   = useState([]);
  const [loadingMsgs,    setLoadingMsgs]    = useState(false);
  const [activeTab,      setActiveTab]      = useState('stats'); // stats | conversations | settings

  const getToken = useCallback(async () => {
    const sb = getSupabaseBrowserClient();
    if (!sb) return null;
    const { data } = await sb.auth.getSession();
    return data?.session?.access_token || null;
  }, []);

  useEffect(() => {
    const sb = getSupabaseBrowserClient();
    if (!sb) { setLoading(false); return; }

    async function load() {
      // Load stats from support_messages
      const [
        { count: totalMsgs },
        { count: aiMsgs },
        { count: handoverConvs },
        { data: recentConvs },
      ] = await Promise.all([
        sb.from('support_messages').select('id', { count: 'exact', head: true }),
        sb.from('support_messages').select('id', { count: 'exact', head: true }).eq('sender_type', 'ai'),
        sb.from('support_conversations').select('id', { count: 'exact', head: true }).eq('requires_human', true),
        sb.from('support_conversations')
          .select('id, subject, status, ai_handled, requires_human, last_message_at, created_at, profiles:user_id(first_name, last_name)')
          .order('last_message_at', { ascending: false })
          .limit(50),
      ]);

      setStats({ totalMsgs: totalMsgs || 0, aiMsgs: aiMsgs || 0, handoverConvs: handoverConvs || 0 });
      setConversations(recentConvs || []);
      setLoading(false);
    }
    load();
  }, []);

  const loadMessages = useCallback(async (convId) => {
    const sb = getSupabaseBrowserClient();
    if (!sb) return;
    setLoadingMsgs(true);
    const { data } = await sb
      .from('support_messages')
      .select('*')
      .eq('conversation_id', convId)
      .order('created_at', { ascending: true });
    setConvMessages(data || []);
    setLoadingMsgs(false);
  }, []);

  const handleSelectConv = useCallback(async (conv) => {
    setSelectedConv(conv);
    await loadMessages(conv.id);
  }, [loadMessages]);

  const handleSaveSettings = async () => {
    setSaving(true);
    // Settings are saved to localStorage for now
    // In production these would be persisted to a Supabase admin_settings table
    localStorage.setItem('veltrix_ai_settings', JSON.stringify(settings));
    await new Promise(r => setTimeout(r, 600));
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  const formatDate = (ts) => new Date(ts).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

  const TABS = [
    { key: 'stats',         label: 'Usage Stats',    icon: 'fa-solid fa-chart-bar' },
    { key: 'conversations', label: 'Conversations',  icon: 'fa-solid fa-comments' },
    { key: 'settings',      label: 'Settings',       icon: 'fa-solid fa-sliders' },
  ];

  return (
    <div className="max-w-5xl space-y-6">
      <div>
        <h1 className="text-xl font-bold text-[#071D36]">AI Assistant Settings</h1>
        <p className="text-sm text-[#52657A] mt-0.5">
          Powered by Groq · Model: <span className="font-mono text-xs bg-[#F0F3F8] px-1.5 py-0.5 rounded">llama-3.3-70b-versatile</span>
        </p>
      </div>

      {/* Status badge */}
      <div className="flex items-center gap-3 bg-white rounded-xl border border-[#e4e9f0] px-5 py-4">
        <div className={`w-3 h-3 rounded-full ${settings.enabled ? 'bg-green-500' : 'bg-[#52657A]'} flex-shrink-0`} />
        <div className="flex-1">
          <p className="text-sm font-semibold text-[#071D36]">
            Assistant is {settings.enabled ? 'Active' : 'Disabled'}
          </p>
          <p className="text-xs text-[#52657A]">
            {settings.enabled
              ? 'The AI assistant is responding to customer queries.'
              : 'The AI assistant is disabled. Customers will see the fallback message.'}
          </p>
        </div>
        <button
          onClick={() => setSettings(s => ({ ...s, enabled: !s.enabled }))}
          className={`flex items-center gap-2 text-sm font-semibold px-4 py-2 rounded-xl transition-colors border ${
            settings.enabled
              ? 'bg-red-50 text-red-600 border-red-200 hover:bg-red-100'
              : 'bg-green-50 text-green-600 border-green-200 hover:bg-green-100'
          }`}
        >
          <i className={`fa-solid ${settings.enabled ? 'fa-pause' : 'fa-play'} text-xs`} />
          {settings.enabled ? 'Disable' : 'Enable'}
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-white border border-[#e4e9f0] rounded-xl p-1.5">
        {TABS.map(tab => (
          <button key={tab.key} onClick={() => setActiveTab(tab.key)}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium transition-all ${
              activeTab === tab.key
                ? 'bg-[#071D36] text-white shadow-sm'
                : 'text-[#52657A] hover:text-[#071D36] hover:bg-[#F0F3F8]'
            }`}>
            <i className={`${tab.icon} text-xs`} />
            {tab.label}
          </button>
        ))}
      </div>

      {/* ── STATS TAB ── */}
      {activeTab === 'stats' && (
        <div className="space-y-5">
          {loading ? (
            <div className="grid grid-cols-3 gap-4 animate-pulse">
              {[...Array(3)].map((_, i) => <div key={i} className="h-24 bg-white rounded-2xl border border-[#e4e9f0]" />)}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {[
                { label: 'Total Messages',       value: stats?.totalMsgs ?? 0,    icon: 'fa-solid fa-message',   color: 'text-[#2687B4]' },
                { label: 'AI Responses',         value: stats?.aiMsgs ?? 0,       icon: 'fa-solid fa-robot',     color: 'text-green-600' },
                { label: 'Human Handovers',      value: stats?.handoverConvs ?? 0,icon: 'fa-solid fa-headset',   color: 'text-amber-600' },
              ].map(s => (
                <div key={s.label} className="bg-white rounded-2xl border border-[#e4e9f0] p-5 flex items-center gap-4">
                  <div className="w-12 h-12 rounded-xl bg-[#F0F3F8] flex items-center justify-center flex-shrink-0">
                    <i className={`${s.icon} ${s.color} text-xl`} />
                  </div>
                  <div>
                    <p className="text-xs text-[#52657A]">{s.label}</p>
                    <p className="text-2xl font-bold text-[#071D36]">{s.value.toLocaleString()}</p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Model info */}
          <div className="bg-white rounded-2xl border border-[#e4e9f0] p-6">
            <h3 className="font-semibold text-[#071D36] mb-4 flex items-center gap-2">
              <i className="fa-solid fa-robot text-[#2687B4]" /> Model Configuration
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {[
                { label: 'Provider',       value: 'Groq' },
                { label: 'Model',          value: 'llama-3.3-70b-versatile' },
                { label: 'Max Tokens',     value: '450' },
                { label: 'Rate Limit',     value: '20 req/min per user' },
              ].map(({ label, value }) => (
                <div key={label} className="bg-[#F0F3F8] rounded-xl p-3">
                  <p className="text-xs text-[#52657A]">{label}</p>
                  <p className="text-sm font-semibold text-[#071D36] mt-0.5 break-all">{value}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Security summary */}
          <div className="bg-white rounded-2xl border border-[#e4e9f0] p-6">
            <h3 className="font-semibold text-[#071D36] mb-4 flex items-center gap-2">
              <i className="fa-solid fa-shield-halved text-[#2687B4]" /> Security Enforcement
            </h3>
            <ul className="space-y-2.5">
              {[
                'All AI requests require a valid Supabase authentication token.',
                'The GROQ_API_KEY is a server-only variable — never exposed to the browser.',
                'The assistant cannot modify balances, accounts or transactions.',
                'Handover triggers detect fraud, security concerns and explicit escalation requests.',
                'Per-user rate limiting: 20 requests per minute.',
                'Input is capped at 1,000 characters per message.',
                'Conversation history is capped at the last 10 messages.',
                'Each customer can only access their own conversation history.',
              ].map((item, i) => (
                <li key={i} className="flex items-start gap-2.5 text-sm text-[#52657A]">
                  <i className="fa-solid fa-check text-green-500 text-xs mt-0.5 flex-shrink-0" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* ── CONVERSATIONS TAB ── */}
      {activeTab === 'conversations' && (
        <div className="flex gap-5 flex-col lg:flex-row" style={{ maxHeight: '60vh' }}>
          {/* List */}
          <div className="w-full lg:w-72 flex-shrink-0 bg-white rounded-2xl border border-[#e4e9f0] flex flex-col overflow-hidden">
            <div className="px-4 py-3 border-b border-[#f0f3f8]">
              <p className="text-sm font-semibold text-[#071D36]">Support Conversations</p>
              <p className="text-xs text-[#52657A]">{conversations.length} total</p>
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-[#f0f3f8]">
              {loading ? [...Array(5)].map((_, i) => (
                <div key={i} className="px-4 py-3.5 animate-pulse space-y-1.5">
                  <div className="h-3.5 bg-[#F0F3F8] rounded w-2/3" />
                  <div className="h-2.5 bg-[#F0F3F8] rounded w-1/2" />
                </div>
              )) : conversations.length === 0 ? (
                <div className="text-center py-8 text-xs text-[#52657A]">No conversations yet.</div>
              ) : conversations.map(conv => {
                const name = conv.profiles
                  ? `${conv.profiles.first_name || ''} ${conv.profiles.last_name || ''}`.trim() || 'Customer'
                  : 'Customer';
                return (
                  <button key={conv.id} onClick={() => handleSelectConv(conv)}
                    className={`w-full text-left px-4 py-3.5 hover:bg-[#FAFCFF] transition-colors ${selectedConv?.id === conv.id ? 'bg-[#DCECF7] border-l-2 border-l-[#2687B4]' : ''}`}>
                    <div className="flex items-start justify-between gap-2 mb-0.5">
                      <p className="text-xs font-semibold text-[#071D36] truncate">{name}</p>
                      <span className={`text-[9px] font-semibold px-1.5 py-0.5 rounded-full border flex-shrink-0 ${
                        conv.status === 'active'   ? 'bg-green-50 text-green-700 border-green-200' :
                        conv.status === 'waiting'  ? 'bg-amber-50 text-amber-700 border-amber-200' :
                        conv.status === 'resolved' ? 'bg-[#F0F3F8] text-[#52657A] border-[#e4e9f0]' :
                        'bg-blue-50 text-blue-700 border-blue-200'
                      }`}>{conv.status}</span>
                    </div>
                    <p className="text-[10px] text-[#52657A] truncate">{conv.subject}</p>
                    <div className="flex items-center gap-2 mt-1">
                      {conv.ai_handled && <span className="text-[9px] bg-[#DCECF7] text-[#2687B4] px-1.5 py-0.5 rounded-full font-semibold">AI</span>}
                      {conv.requires_human && <span className="text-[9px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded-full font-semibold">Needs agent</span>}
                      <span className="text-[9px] text-[#a0aab4] ml-auto">{formatDate(conv.last_message_at)}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Messages panel */}
          <div className="flex-1 bg-white rounded-2xl border border-[#e4e9f0] flex flex-col overflow-hidden">
            {!selectedConv ? (
              <div className="flex-1 flex items-center justify-center">
                <div className="text-center space-y-2">
                  <i className="fa-solid fa-comments text-[#DCECF7] text-5xl" />
                  <p className="text-sm text-[#52657A]">Select a conversation to review</p>
                </div>
              </div>
            ) : (
              <>
                <div className="px-5 py-3.5 border-b border-[#f0f3f8] flex items-center justify-between">
                  <div>
                    <p className="text-sm font-semibold text-[#071D36]">{selectedConv.subject}</p>
                    <p className="text-xs text-[#52657A]">{selectedConv.id.slice(0, 8)}…</p>
                  </div>
                </div>
                <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3 bg-[#F8FAFC]">
                  {loadingMsgs ? (
                    <div className="text-center py-8"><i className="fa-solid fa-spinner fa-spin text-[#2687B4]" /></div>
                  ) : convMessages.length === 0 ? (
                    <div className="text-center py-8 text-xs text-[#52657A]">No messages in this conversation.</div>
                  ) : convMessages.map(msg => {
                    const isCustomer = msg.sender_type === 'customer';
                    const isSystem   = msg.sender_type === 'system';
                    if (isSystem) return (
                      <div key={msg.id} className="flex justify-center">
                        <span className="text-[10px] text-[#52657A] bg-[#F0F3F8] border border-[#e4e9f0] px-3 py-1 rounded-full">{msg.content}</span>
                      </div>
                    );
                    return (
                      <div key={msg.id} className={`flex gap-2 ${isCustomer ? 'justify-end' : 'justify-start'}`}>
                        {!isCustomer && (
                          <div className={`w-6 h-6 rounded-full flex items-center justify-center text-white text-[9px] font-bold flex-shrink-0 mt-auto ${msg.sender_type === 'ai' ? 'bg-[#071D36]' : 'bg-[#2687B4]'}`}>
                            {msg.sender_type === 'ai' ? 'AI' : 'A'}
                          </div>
                        )}
                        <div className={`max-w-[75%] flex flex-col gap-0.5 ${isCustomer ? 'items-end' : 'items-start'}`}>
                          {!isCustomer && <span className="text-[9px] text-[#52657A] px-1">{msg.sender_type === 'ai' ? 'AI Assistant' : 'Agent'}</span>}
                          <div className={`px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed ${
                            isCustomer
                              ? 'bg-[#071D36] text-white rounded-tr-sm'
                              : 'bg-white border border-[#e4e9f0] text-[#071D36] rounded-tl-sm'
                          }`}>{msg.content}</div>
                          <span className="text-[9px] text-[#a0aab4] px-1">{formatDate(msg.created_at)}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ── SETTINGS TAB ── */}
      {activeTab === 'settings' && (
        <div className="bg-white rounded-2xl border border-[#e4e9f0] p-7 space-y-6">
          <h3 className="font-semibold text-[#071D36]">Assistant Configuration</h3>

          {/* Enable/disable */}
          <div className="flex items-center justify-between gap-4 p-4 bg-[#F0F3F8] rounded-xl">
            <div>
              <p className="text-sm font-semibold text-[#071D36]">AI Assistant Enabled</p>
              <p className="text-xs text-[#52657A]">When disabled, the fallback message is shown instead.</p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input type="checkbox" checked={settings.enabled} onChange={e => setSettings(s => ({ ...s, enabled: e.target.checked }))} className="sr-only peer" />
              <div className="w-11 h-6 bg-[#dce3ec] rounded-full peer peer-checked:bg-[#2687B4] transition-colors after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:after:translate-x-5" />
            </label>
          </div>

          {/* Fallback message */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-[#071D36]">Fallback Message</label>
            <p className="text-xs text-[#52657A]">Shown when the AI is unavailable or disabled.</p>
            <textarea
              value={settings.fallbackMessage}
              onChange={e => setSettings(s => ({ ...s, fallbackMessage: e.target.value }))}
              rows={3}
              className="w-full rounded-xl border border-[#dce3ec] text-sm text-[#071D36] px-4 py-3 outline-none focus:border-[#2687B4] focus:ring-2 focus:ring-[#DCECF7] transition-all resize-none"
            />
          </div>

          {/* Custom instructions */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-[#071D36]">Custom Support Instructions</label>
            <p className="text-xs text-[#52657A]">Additional guidance appended to the AI system prompt.</p>
            <textarea
              value={settings.customInstructions}
              onChange={e => setSettings(s => ({ ...s, customInstructions: e.target.value }))}
              rows={4}
              className="w-full rounded-xl border border-[#dce3ec] text-sm text-[#071D36] px-4 py-3 outline-none focus:border-[#2687B4] focus:ring-2 focus:ring-[#DCECF7] transition-all resize-none"
            />
            <p className="text-xs text-[#a0aab4]">Note: Core security restrictions cannot be overridden by custom instructions.</p>
          </div>

          {/* Save */}
          <div className="flex items-center gap-3 pt-2">
            <button onClick={handleSaveSettings} disabled={saving}
              className="flex items-center gap-2 bg-[#071D36] hover:bg-[#102B48] disabled:opacity-50 text-white font-semibold px-6 py-2.5 rounded-xl text-sm transition-colors">
              {saving ? <><i className="fa-solid fa-spinner fa-spin" />Saving…</> : <><i className="fa-solid fa-floppy-disk" />Save Settings</>}
            </button>
            {saved && (
              <span className="text-sm text-green-600 flex items-center gap-1.5 font-medium">
                <i className="fa-solid fa-circle-check text-green-500" />Settings saved
              </span>
            )}
          </div>

          <div className="bg-[#DCECF7] border border-[#b8d8ef] rounded-xl p-4 text-xs text-[#1a5a82]">
            <p className="font-semibold mb-1 flex items-center gap-1.5"><i className="fa-solid fa-circle-info" />Note on settings persistence</p>
            <p>Settings are currently saved to browser localStorage for demonstration. In production, persist to a Supabase <code className="bg-white/60 px-1 rounded">admin_settings</code> table with RLS enforced.</p>
          </div>
        </div>
      )}
    </div>
  );
}
