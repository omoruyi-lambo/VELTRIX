'use client';

import { useEffect, useState } from 'react';
import PageHeader from '@/components/dashboard/PageHeader';
import EmptyState from '@/components/dashboard/EmptyState';
import { getSupabaseBrowserClient } from '@/lib/supabase/browserClient';

const CATEGORIES = [
  { key: 'all',         label: 'All',          icon: 'fa-solid fa-layer-group' },
  { key: 'account',     label: 'Account',       icon: 'fa-solid fa-wallet' },
  { key: 'security',    label: 'Security',      icon: 'fa-solid fa-shield-halved' },
  { key: 'transaction', label: 'Transactions',  icon: 'fa-solid fa-receipt' },
  { key: 'investment',  label: 'Investments',   icon: 'fa-solid fa-chart-line' },
  { key: 'general',     label: 'General',       icon: 'fa-solid fa-bullhorn' },
];

const CATEGORY_ICONS = {
  account:     { icon: 'fa-solid fa-wallet',        bg: 'bg-blue-50',   text: 'text-blue-600'  },
  security:    { icon: 'fa-solid fa-shield-halved', bg: 'bg-red-50',    text: 'text-red-600'   },
  transaction: { icon: 'fa-solid fa-receipt',       bg: 'bg-green-50',  text: 'text-green-600' },
  investment:  { icon: 'fa-solid fa-chart-line',    bg: 'bg-purple-50', text: 'text-purple-600'},
  general:     { icon: 'fa-solid fa-bullhorn',      bg: 'bg-[#DCECF7]', text: 'text-[#2687B4]' },
};

export default function NotificationsPage() {
  const hasSupabase = Boolean(getSupabaseBrowserClient());
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(hasSupabase);
  const [activeCategory, setActiveCategory] = useState('all');
  const [marking, setMarking] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    async function load() {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { setLoading(false); return; }
      const { data, error: queryError } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', session.user.id)
        .order('created_at', { ascending: false });
      if (queryError) { console.error('[SORELO] Notifications query failed:', queryError.message); setError('Notifications are currently unavailable. Please try again shortly.'); }
      else setNotifications(data || []);
      setLoading(false);
    }
    load();
  }, []);

  const markAllRead = async () => {
    setMarking(true);
    const supabase = getSupabaseBrowserClient();
    if (!supabase) { setMarking(false); return; }
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) { setMarking(false); return; }
    const { error: updateError } = await supabase
      .from('notifications')
      .update({ read: true })
      .eq('user_id', session.user.id)
      .eq('read', false);
    if (updateError) { console.error('[SORELO] Mark notifications read failed:', updateError.message); setError('Unable to mark notifications as read. Please try again.'); }
    else setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    setMarking(false);
  };

  const filtered = activeCategory === 'all'
    ? notifications
    : notifications.filter((n) => n.category === activeCategory);

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader
        icon="fa-solid fa-bell"
        title="Notifications"
        subtitle="Stay up to date with your account activity."
        breadcrumb={[{ label: 'Notifications' }]}
        actions={
          unreadCount > 0 ? (
            <button
              onClick={markAllRead}
              disabled={marking}
              className="flex items-center gap-2 text-sm font-medium text-[#2687B4] hover:text-[#1a6a9a] border border-[#DCECF7] hover:border-[#2687B4] px-4 py-2 rounded-xl transition-all disabled:opacity-50"
            >
              <i className="fa-solid fa-check-double text-xs" />
              {marking ? 'Marking…' : `Mark all read (${unreadCount})`}
            </button>
          ) : null
        }
      />
      {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

      {/* Category filter */}
      <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-1">
        {CATEGORIES.map((cat) => (
          <button
            key={cat.key}
            onClick={() => setActiveCategory(cat.key)}
            className={`flex-shrink-0 flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all border ${
              activeCategory === cat.key
                ? 'bg-[#071D36] text-white border-[#071D36]'
                : 'bg-white text-[#52657A] border-[#e4e9f0] hover:border-[#2687B4] hover:text-[#071D36]'
            }`}
          >
            <i className={`${cat.icon} text-xs`} />
            {cat.label}
          </button>
        ))}
      </div>

      {/* Notifications list */}
      <div className="bg-white rounded-2xl border border-[#e4e9f0] overflow-hidden">
        {loading ? (
          <div className="divide-y divide-[#f0f3f8]">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="flex items-start gap-4 p-5 animate-pulse">
                <div className="w-10 h-10 rounded-xl bg-[#F0F3F8] flex-shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 bg-[#F0F3F8] rounded w-2/3" />
                  <div className="h-3 bg-[#F0F3F8] rounded w-full" />
                </div>
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon="fa-solid fa-bell"
            title="No notifications"
            description={activeCategory === 'all' ? 'You have no notifications yet.' : `No ${activeCategory} notifications found.`}
          />
        ) : (
          <ul className="divide-y divide-[#f0f3f8]">
            {filtered.map((n) => {
              const meta = CATEGORY_ICONS[n.category] || CATEGORY_ICONS.general;
              const date = new Date(n.created_at).toLocaleDateString('en-GB', {
                day: 'numeric', month: 'short', year: 'numeric',
              });
              return (
                <li key={n.id} className={`flex items-start gap-4 p-5 transition-colors ${!n.read ? 'bg-[#FAFCFF]' : ''}`}>
                  <div className={`w-10 h-10 rounded-xl ${meta.bg} flex items-center justify-center flex-shrink-0`}>
                    <i className={`${meta.icon} ${meta.text} text-sm`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-3">
                      <p className={`text-sm leading-tight ${!n.read ? 'font-semibold text-[#071D36]' : 'font-medium text-[#071D36]'}`}>
                        {n.title}
                      </p>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        {!n.read && <span className="w-2 h-2 rounded-full bg-[#2687B4] flex-shrink-0" />}
                        <span className="text-xs text-[#52657A] whitespace-nowrap">{date}</span>
                      </div>
                    </div>
                    <p className="text-sm text-[#52657A] mt-1 leading-relaxed">{n.body}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
