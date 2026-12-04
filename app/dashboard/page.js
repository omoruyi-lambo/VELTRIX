'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getSupabaseBrowserClient } from '@/lib/supabase/browserClient';
import PageHeader from '@/components/dashboard/PageHeader';
import EmptyState from '@/components/dashboard/EmptyState';

const QUICK_ACTIONS = [
  { label: 'Transfer Money',      href: '/dashboard/transfers',     icon: 'fa-solid fa-arrow-right-arrow-left', color: 'bg-[#071D36]',   text: 'text-[#2687B4]' },
  { label: 'Deposit Funds',       href: '/dashboard/deposits',      icon: 'fa-solid fa-arrow-down-to-line',     color: 'bg-[#F0F3F8]',   text: 'text-[#2687B4]' },
  { label: 'Withdraw Funds',      href: '/dashboard/withdrawals',   icon: 'fa-solid fa-arrow-up-from-line',     color: 'bg-[#F0F3F8]',   text: 'text-[#2687B4]' },
  { label: 'Transactions',        href: '/dashboard/transactions',  icon: 'fa-solid fa-list-ul',                color: 'bg-[#F0F3F8]',   text: 'text-[#2687B4]' },
  { label: 'Investments',         href: '/dashboard/investments',   icon: 'fa-solid fa-chart-line',             color: 'bg-[#F0F3F8]',   text: 'text-[#2687B4]' },
];

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

function formatDate() {
  return new Date().toLocaleDateString('en-GB', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  });
}

export default function DashboardPage() {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [accounts, setAccounts] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) { setLoading(false); return; }

    async function load() {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { setLoading(false); return; }
      setUser(session.user);

      const [{ data: prof }, { data: accts }, { data: notifs }] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', session.user.id).single(),
        supabase.from('account_metadata').select('*').eq('user_id', session.user.id).order('created_at', { ascending: false }),
        supabase.from('notifications').select('*').eq('user_id', session.user.id).eq('read', false).order('created_at', { ascending: false }).limit(5),
      ]);

      setProfile(prof || {});
      setAccounts(accts || []);
      setNotifications(notifs || []);
      setLoading(false);
    }

    load();
  }, []);

  const firstName = profile?.first_name || user?.user_metadata?.first_name || 'there';

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-24 bg-white rounded-2xl border border-[#e4e9f0]" />
        <div className="grid grid-cols-5 gap-3">
          {[...Array(5)].map((_, i) => <div key={i} className="h-24 bg-white rounded-2xl border border-[#e4e9f0]" />)}
        </div>
        <div className="h-48 bg-white rounded-2xl border border-[#e4e9f0]" />
      </div>
    );
  }

  return (
    <div className="space-y-7 max-w-6xl">

      {/* ── Welcome banner ── */}
      <div className="bg-[#071D36] rounded-2xl p-6 sm:p-8 relative overflow-hidden">
        <div className="absolute inset-0 opacity-[0.03]"
          style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, white 1px, transparent 0)', backgroundSize: '28px 28px' }}
          aria-hidden="true" />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-[#2687B4] text-xs font-semibold uppercase tracking-widest mb-1">{formatDate()}</p>
            <h1 className="text-2xl sm:text-3xl font-bold text-white mb-1">
              {getGreeting()}, {firstName}
            </h1>
            <p className="text-white/50 text-sm">Welcome to your VELTRIX dashboard. Here&apos;s your overview.</p>
          </div>
          <Link
            href="/dashboard/profile"
            className="flex-shrink-0 inline-flex items-center gap-2 bg-white/10 hover:bg-white/15 border border-white/15 text-white text-sm font-medium px-4 py-2.5 rounded-xl transition-colors"
          >
            <i className="fa-solid fa-user-circle text-sm" />
            My Profile
          </Link>
        </div>
      </div>

      {/* ── Quick actions ── */}
      <div>
        <h2 className="text-sm font-semibold text-[#52657A] uppercase tracking-wider mb-4">Quick Actions</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {QUICK_ACTIONS.map((a) => (
            <Link
              key={a.label}
              href={a.href}
              className="group bg-white hover:shadow-md border border-[#e4e9f0] rounded-2xl p-4 flex flex-col items-center gap-3 text-center transition-all hover:border-[#DCECF7]"
            >
              <div className={`w-12 h-12 rounded-xl ${a.color} flex items-center justify-center group-hover:scale-105 transition-transform`}>
                <i className={`${a.icon} ${a.text} text-lg`} />
              </div>
              <span className="text-xs font-semibold text-[#071D36] leading-tight">{a.label}</span>
            </Link>
          ))}
        </div>
      </div>

      {/* ── Account summary ── */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold text-[#52657A] uppercase tracking-wider">My Accounts</h2>
          <Link href="/dashboard/accounts" className="text-xs font-semibold text-[#2687B4] hover:text-[#1a6a9a] transition-colors flex items-center gap-1">
            View all <i className="fa-solid fa-arrow-right text-[9px]" />
          </Link>
        </div>

        {accounts.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#e4e9f0] border-dashed">
            <EmptyState
              icon="fa-solid fa-wallet"
              title="No accounts connected yet"
              description="Your accounts will appear here once your VELTRIX account has been fully set up by our team."
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
            {accounts.map((acc) => (
              <div key={acc.id} className="bg-white rounded-2xl border border-[#e4e9f0] p-5 hover:shadow-md transition-all">
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <p className="text-xs text-[#52657A] font-medium uppercase tracking-wider">{acc.account_name}</p>
                    <p className="text-lg font-bold text-[#071D36] mt-0.5">{acc.currency}</p>
                  </div>
                  <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
                    acc.status === 'active'
                      ? 'bg-green-50 text-green-700 border border-green-200'
                      : acc.status === 'pending'
                      ? 'bg-amber-50 text-amber-700 border border-amber-200'
                      : 'bg-[#F0F3F8] text-[#52657A] border border-[#e4e9f0]'
                  }`}>
                    {acc.status.charAt(0).toUpperCase() + acc.status.slice(1)}
                  </span>
                </div>
                <p className="text-sm font-mono text-[#52657A] mb-4 tracking-widest">
                  {acc.masked_number || '•••• •••• •••• ••••'}
                </p>
                <Link
                  href="/dashboard/accounts"
                  className="text-xs font-semibold text-[#2687B4] hover:text-[#1a6a9a] transition-colors flex items-center gap-1"
                >
                  View details <i className="fa-solid fa-arrow-right text-[9px]" />
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── Recent activity ── */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">

        {/* Transactions */}
        <div className="bg-white rounded-2xl border border-[#e4e9f0]">
          <div className="flex items-center justify-between px-6 py-4 border-b border-[#f0f3f8]">
            <h2 className="font-semibold text-[#071D36] text-sm">Recent Transactions</h2>
            <Link href="/dashboard/transactions" className="text-xs font-semibold text-[#2687B4] hover:text-[#1a6a9a] transition-colors flex items-center gap-1">
              View all <i className="fa-solid fa-arrow-right text-[9px]" />
            </Link>
          </div>
          <EmptyState
            icon="fa-solid fa-receipt"
            title="No transactions yet"
            description="Your transaction history will appear here once your accounts are active."
          />
        </div>

        {/* Notifications */}
        <div className="bg-white rounded-2xl border border-[#e4e9f0]">
          <div className="flex items-center justify-between px-6 py-4 border-b border-[#f0f3f8]">
            <h2 className="font-semibold text-[#071D36] text-sm">Notifications</h2>
            <Link href="/dashboard/notifications" className="text-xs font-semibold text-[#2687B4] hover:text-[#1a6a9a] transition-colors flex items-center gap-1">
              View all <i className="fa-solid fa-arrow-right text-[9px]" />
            </Link>
          </div>
          {notifications.length === 0 ? (
            <EmptyState
              icon="fa-solid fa-bell"
              title="All caught up"
              description="You have no new notifications."
            />
          ) : (
            <ul className="divide-y divide-[#f0f3f8]">
              {notifications.map((n) => (
                <li key={n.id} className="px-6 py-4 flex items-start gap-3">
                  <div className="w-8 h-8 rounded-lg bg-[#DCECF7] flex items-center justify-center flex-shrink-0 mt-0.5">
                    <i className="fa-solid fa-bell text-[#2687B4] text-xs" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-[#071D36] truncate">{n.title}</p>
                    <p className="text-xs text-[#52657A] mt-0.5 line-clamp-2">{n.body}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* ── Investment teaser ── */}
      <div className="bg-[#071D36] rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center gap-6 relative overflow-hidden">
        <div className="absolute inset-0 opacity-[0.03]"
          style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, white 1px, transparent 0)', backgroundSize: '24px 24px' }}
          aria-hidden="true" />
        <div className="relative z-10 flex-1">
          <p className="text-[#2687B4] text-xs font-semibold uppercase tracking-widest mb-2">VELTRIX Investments</p>
          <h3 className="text-xl font-bold text-white mb-2">Grow Your Wealth with Confidence</h3>
          <p className="text-white/50 text-sm leading-relaxed max-w-md">
            Access global investment opportunities, buy shares and track your portfolio — all in one place.
          </p>
        </div>
        <Link
          href="/dashboard/investments"
          className="relative z-10 flex-shrink-0 inline-flex items-center gap-2 bg-white text-[#071D36] font-semibold text-sm px-5 py-3 rounded-xl hover:bg-[#DCECF7] transition-colors"
        >
          Explore Investments
          <i className="fa-solid fa-arrow-right text-xs" />
        </Link>
      </div>
    </div>
  );
}
