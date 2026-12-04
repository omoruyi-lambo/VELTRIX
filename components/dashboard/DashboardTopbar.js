'use client';

import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { getSupabaseBrowserClient } from '@/lib/supabase/browserClient';

export default function DashboardTopbar({ user, profile, unreadCount = 0, onMenuOpen }) {
  const router = useRouter();
  const [profileOpen, setProfileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const profileRef = useRef(null);

  const displayName = profile?.first_name
    ? `${profile.first_name} ${profile.last_name || ''}`.trim()
    : user?.email?.split('@')[0] || 'Customer';

  const initials = profile?.first_name
    ? `${profile.first_name[0]}${profile.last_name?.[0] || ''}`.toUpperCase()
    : (user?.email?.[0] || 'V').toUpperCase();

  useEffect(() => {
    function handleClick(e) {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const handleLogout = async () => {
    setLoggingOut(true);
    const supabase = getSupabaseBrowserClient();
    if (supabase) await supabase.auth.signOut();
    router.push('/login');
  };

  return (
    <header className="h-16 bg-white border-b border-[#e4e9f0] flex items-center px-4 sm:px-6 gap-4 flex-shrink-0 z-30">

      {/* Hamburger — mobile only */}
      <button
        onClick={onMenuOpen}
        className="lg:hidden text-[#52657A] hover:text-[#071D36] p-1.5 rounded-lg transition-colors"
        aria-label="Open navigation"
      >
        <i className="fa-solid fa-bars text-lg" />
      </button>

      {/* Page title area — hidden on small screens */}
      <div className="hidden sm:flex items-center gap-2 flex-1">
        <div className="text-xs text-[#52657A]">
          <span className="font-medium text-[#071D36]">VELTRIX</span>
          <span className="mx-1.5 text-[#c8d3de]">/</span>
          <span>Dashboard</span>
        </div>
      </div>

      <div className="flex-1 sm:flex-none" />

      {/* Search */}
      <div className="relative flex items-center">
        {searchOpen && (
          <input
            type="text"
            autoFocus
            onBlur={() => setSearchOpen(false)}
            placeholder="Search dashboard…"
            className="absolute right-9 w-52 sm:w-64 bg-[#F0F3F8] text-[#071D36] placeholder-[#a0aab4] text-sm px-3.5 py-2 rounded-xl border border-[#dce3ec] outline-none focus:border-[#2687B4] transition-all"
          />
        )}
        <button
          onClick={() => setSearchOpen(!searchOpen)}
          className="w-9 h-9 rounded-xl flex items-center justify-center text-[#52657A] hover:bg-[#F0F3F8] hover:text-[#071D36] transition-colors"
          aria-label="Search"
        >
          <i className="fa-solid fa-magnifying-glass text-sm" />
        </button>
      </div>

      {/* Notifications */}
      <Link
        href="/dashboard/notifications"
        className="relative w-9 h-9 rounded-xl flex items-center justify-center text-[#52657A] hover:bg-[#F0F3F8] hover:text-[#071D36] transition-colors"
        aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ''}`}
      >
        <i className="fa-solid fa-bell text-sm" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-[#2687B4] text-white text-[9px] font-bold rounded-full flex items-center justify-center">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </Link>

      {/* Profile dropdown */}
      <div className="relative" ref={profileRef}>
        <button
          onClick={() => setProfileOpen(!profileOpen)}
          className="flex items-center gap-2.5 pl-2 pr-3 py-1.5 rounded-xl hover:bg-[#F0F3F8] transition-colors"
        >
          <div className="w-8 h-8 rounded-full bg-[#071D36] flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
            {initials}
          </div>
          <span className="hidden sm:block text-sm font-medium text-[#071D36] max-w-[120px] truncate">
            {displayName}
          </span>
          <i className={`fa-solid fa-chevron-down text-[#52657A] text-[10px] transition-transform hidden sm:block ${profileOpen ? 'rotate-180' : ''}`} />
        </button>

        {profileOpen && (
          <div className="absolute right-0 top-full mt-2 w-52 bg-white rounded-xl border border-[#e4e9f0] shadow-xl z-50 overflow-hidden">
            <div className="px-4 py-3 border-b border-[#f0f3f8]">
              <p className="text-sm font-semibold text-[#071D36] truncate">{displayName}</p>
              <p className="text-xs text-[#52657A] truncate">{user?.email}</p>
            </div>
            <div className="py-1">
              {[
                { label: 'My Profile',  href: '/dashboard/profile',  icon: 'fa-solid fa-user' },
                { label: 'Security',    href: '/dashboard/security', icon: 'fa-solid fa-shield-halved' },
                { label: 'Support',     href: '/dashboard/support',  icon: 'fa-solid fa-headset' },
              ].map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setProfileOpen(false)}
                  className="flex items-center gap-3 px-4 py-2.5 text-sm text-[#10233D] hover:bg-[#F0F3F8] transition-colors"
                >
                  <i className={`${item.icon} text-[#52657A] text-xs w-4 text-center`} />
                  {item.label}
                </Link>
              ))}
            </div>
            <div className="border-t border-[#f0f3f8] py-1">
              <button
                onClick={handleLogout}
                disabled={loggingOut}
                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 transition-colors disabled:opacity-50"
              >
                <i className="fa-solid fa-arrow-right-from-bracket text-xs w-4 text-center" />
                {loggingOut ? 'Signing out…' : 'Sign Out'}
              </button>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
