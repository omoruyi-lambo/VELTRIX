'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import DashboardSidebar from '@/components/dashboard/DashboardSidebar';
import DashboardTopbar from '@/components/dashboard/DashboardTopbar';
import LiveSupportChat from '@/components/support/LiveSupportChat';
import { getSupabaseBrowserClient } from '@/lib/supabase/browserClient';

export default function DashboardLayout({ children }) {
  const router = useRouter();
  const hasSupabase = Boolean(getSupabaseBrowserClient());
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(hasSupabase);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notificationError, setNotificationError] = useState('');

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();

    const handleProfileUpdate = (event) => {
      if (event.detail) setProfile((current) => ({ ...(current || {}), ...event.detail }));
    };
    window.addEventListener('sorelo:profile-updated', handleProfileUpdate);

    if (!supabase) {
      // Credentials not configured — still show dashboard shell in dev
      return () => window.removeEventListener('sorelo:profile-updated', handleProfileUpdate);
    }

    async function init() {
      const { data: { session } } = await supabase.auth.getSession();

      if (!session) {
        router.replace('/login');
        return;
      }

      setUser(session.user);

      // Ensure the user has a financial account — await so it's ready before page renders
      try {
        await fetch('/api/account/setup', {
          method:  'POST',
          headers: { Authorization: `Bearer ${session.access_token}` },
        });
      } catch {
        // Non-fatal — page still loads even if setup fails
      }

      // Fetch profile
      const { data: profileData } = await supabase
        .from('profiles')
        .select('first_name, last_name, phone, country_code, avatar_url, created_at')
        .eq('id', session.user.id)
        .single();

      setProfile(profileData || {});

      // Fetch unread notification count
      const { count, error: notificationQueryError } = await supabase
        .from('notifications')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', session.user.id)
        .eq('read', false);

      if (notificationQueryError) { console.error('[SORELO] Notification count query failed:', notificationQueryError.message); setNotificationError('Notifications are temporarily unavailable.'); }
      else setUnreadCount(count ?? 0);
      setLoading(false);
    }

    init();

    // Listen for auth changes
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT' || !session) {
        router.replace('/login');
      }
    });

    return () => {
      listener?.subscription?.unsubscribe();
      window.removeEventListener('sorelo:profile-updated', handleProfileUpdate);
    };
  }, [router]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F0F3F8] flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[#071D36]">
            <i className="fa-solid fa-spinner fa-spin text-[#2687B4] text-2xl" />
          </div>
          <p className="text-sm text-[#52657A]">Loading your dashboard…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-[#F0F3F8] overflow-hidden">

      {/* ── Desktop sidebar (always visible) ── */}
      <div className="hidden lg:flex lg:flex-shrink-0">
        <DashboardSidebar user={user} profile={profile} />
      </div>

      {/* ── Mobile sidebar overlay ── */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* ── Mobile sidebar drawer ── */}
      <div
        className={`fixed top-0 left-0 h-full z-50 lg:hidden transform transition-transform duration-300 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <DashboardSidebar
          user={user}
          profile={profile}
          onClose={() => setSidebarOpen(false)}
        />
      </div>

      {/* ── Main area ── */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <DashboardTopbar
          user={user}
          profile={profile}
          unreadCount={unreadCount}
          onMenuOpen={() => setSidebarOpen(true)}
        />
        {notificationError && <div role="alert" className="mx-4 mt-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-900">{notificationError}</div>}

        {/* Scrollable page content */}
        <main className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 py-6">
          {children}
        </main>
        {/* Live support chat — available on all dashboard pages */}
        <LiveSupportChat user={user} />
      </div>
    </div>
  );
}
