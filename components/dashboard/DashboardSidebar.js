'use client';

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { getSupabaseBrowserClient } from '@/lib/supabase/browserClient';
import { useRouter } from 'next/navigation';

const NAV = [
  {
    section: 'OVERVIEW',
    items: [
      { label: 'Dashboard',   href: '/dashboard',                icon: 'fa-solid fa-house' },
    ],
  },
  {
    section: 'BANKING',
    items: [
      { label: 'My Accounts',   href: '/dashboard/accounts',      icon: 'fa-solid fa-wallet' },
      { label: 'Transactions',  href: '/dashboard/transactions',  icon: 'fa-solid fa-list-ul' },
      { label: 'Transfers',     href: '/dashboard/transfers',     icon: 'fa-solid fa-arrow-right-arrow-left' },
      { label: 'Deposits',      href: '/dashboard/deposits',      icon: 'fa-solid fa-arrow-down-to-line' },
      { label: 'Withdrawals',   href: '/dashboard/withdrawals',   icon: 'fa-solid fa-arrow-up-from-line' },
      { label: 'Savings',       href: '/dashboard/savings',       icon: 'fa-solid fa-piggy-bank' },
    ],
  },
  {
    section: 'INVESTMENTS',
    items: [
      { label: 'Marketplace',   href: '/dashboard/investments',   icon: 'fa-solid fa-chart-line' },
      { label: 'My Portfolio',  href: '/dashboard/portfolio',     icon: 'fa-solid fa-briefcase' },
    ],
  },
  {
    section: 'SUPPORT',
    items: [
      { label: 'Notifications', href: '/dashboard/notifications', icon: 'fa-solid fa-bell' },
      { label: 'Live Chat',     href: '/dashboard/support',       icon: 'fa-solid fa-comments' },
    ],
  },
  {
    section: 'ACCOUNT',
    items: [
      { label: 'My Profile',    href: '/dashboard/profile',       icon: 'fa-solid fa-user-circle' },
      { label: 'Security',      href: '/dashboard/security',      icon: 'fa-solid fa-shield-halved' },
    ],
  },
];

function NavItem({ item, pathname, onClick }) {
  const active = pathname === item.href;
  return (
    <Link
      href={item.href}
      onClick={onClick}
      className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all group ${
        active
          ? 'bg-[#2687B4] text-white shadow-sm'
          : 'text-white/60 hover:text-white hover:bg-white/8'
      }`}
    >
      <i className={`${item.icon} w-4 text-center flex-shrink-0 ${active ? 'text-white' : 'text-white/50 group-hover:text-white'}`} />
      <span className="truncate">{item.label}</span>
    </Link>
  );
}

export default function DashboardSidebar({ user, profile, onClose }) {
  const pathname = usePathname();
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);
    const supabase = getSupabaseBrowserClient();
    if (supabase) await supabase.auth.signOut();
    router.push('/login');
  };

  const displayName = profile?.first_name
    ? `${profile.first_name} ${profile.last_name || ''}`.trim()
    : user?.email?.split('@')[0] || 'Customer';

  const initials = profile?.first_name
    ? `${profile.first_name[0]}${profile.last_name?.[0] || ''}`.toUpperCase()
    : (user?.email?.[0] || 'V').toUpperCase();

  return (
    <div className="flex flex-col h-full bg-[#071D36] w-64 flex-shrink-0">

      {/* Logo */}
      <div className="flex items-center justify-between px-5 h-16 border-b border-white/8 flex-shrink-0">
        <Link href="/" className="relative w-[130px] h-[40px]">
          <Image
            src="/veltrix-logo.png"
            alt="VELTRIX"
            fill
            className="object-contain object-left brightness-0 invert"
            priority
          />
        </Link>
        {onClose && (
          <button onClick={onClose} className="lg:hidden text-white/60 hover:text-white p-1" aria-label="Close menu">
            <i className="fa-solid fa-xmark text-lg" />
          </button>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5 scrollbar-hide">
        {NAV.map((group) => (
          <div key={group.section}>
            <p className="text-white/25 text-[10px] font-semibold uppercase tracking-widest px-3 mb-1.5">
              {group.section}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => (
                <NavItem key={item.href} item={item} pathname={pathname} onClick={onClose} />
              ))}
            </div>
          </div>
        ))}
      </nav>

      {/* Profile + Logout */}
      <div className="flex-shrink-0 border-t border-white/8 p-3 space-y-1">
        <Link
          href="/dashboard/profile"
          onClick={onClose}
          className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-white/8 transition-colors group"
        >
          <div className="w-8 h-8 rounded-full bg-[#2687B4] flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
            {initials}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-white text-sm font-medium truncate">{displayName}</p>
            <p className="text-white/40 text-xs truncate">{user?.email || ''}</p>
          </div>
        </Link>
        <button
          onClick={handleLogout}
          disabled={loggingOut}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-white/60 hover:text-white hover:bg-white/8 transition-all disabled:opacity-50"
        >
          <i className="fa-solid fa-arrow-right-from-bracket w-4 text-center text-white/50" />
          {loggingOut ? 'Signing out…' : 'Sign Out'}
        </button>
      </div>
    </div>
  );
}
