'use client';

import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { getSupabaseBrowserClient } from '@/lib/supabase/browserClient';

const NAV = [
  {
    section: 'OVERVIEW',
    items: [
      { label: 'Balance Management', href: '/admin/balance',      icon: 'fa-solid fa-scale-balanced' },
      { label: 'All Customers',      href: '/admin/accounts',     icon: 'fa-solid fa-users' },
      { label: 'Customer Accounts',  href: '/admin/verification', icon: 'fa-solid fa-user-check' },
      { label: 'Adjustment History', href: '/admin/customers',    icon: 'fa-solid fa-clock-rotate-left' },
    ],
  },
  {
    section: 'TRANSFERS',
    items: [
      { label: 'All Transfers', href: '/admin/transfers', icon: 'fa-solid fa-arrow-right-arrow-left' },
    ],
  },
  {
    section: 'AI & SUPPORT',
    items: [
      { label: 'AI Settings',   href: '/admin/ai',      icon: 'fa-solid fa-robot' },
      { label: 'Support Queue', href: '/admin/support', icon: 'fa-solid fa-headset' },
    ],
  },
];

export default function AdminLayout({ children }) {
  const router   = useRouter();
  const pathname = usePathname();
  const [admin,   setAdmin]   = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) { setLoading(false); return; }

    async function init() {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { router.replace('/login'); return; }

      // OWNER BYPASS — allows the account owner to access admin
      // without needing database rows in institution_members or support_agents.
      // To add more admins, run the SQL in the Supabase setup guide.
      const ADMIN_EMAILS = [
        'isaiahomoruyi4@gmail.com',
      ];

      if (ADMIN_EMAILS.includes(session.user.email?.toLowerCase())) {
        setAdmin({
          displayName: session.user.email.split('@')[0],
          role:        'admin',
          email:       session.user.email,
        });
        setLoading(false);
        return;
      }

      // Check institution_members (admin/operations/compliance/approver)
      const { data: member } = await supabase
        .from('institution_members')
        .select('role, institution_id, status')
        .eq('user_id', session.user.id)
        .in('role', ['admin','operations','compliance','approver'])
        .eq('status', 'active')
        .maybeSingle();

      if (member) {
        setAdmin({ displayName: session.user.email?.split('@')[0] || 'Admin', role: member.role, email: session.user.email });
        setLoading(false);
        return;
      }

      // Also allow support_agents
      const { data: agentRecord } = await supabase
        .from('support_agents')
        .select('display_name, is_active')
        .eq('user_id', session.user.id)
        .maybeSingle();

      if (agentRecord && agentRecord.is_active) {
        setAdmin({ displayName: agentRecord.display_name || 'Agent', role: 'agent', email: session.user.email });
        setLoading(false);
        return;
      }

      // Not authorised — redirect to customer dashboard
      router.replace('/dashboard');
    }

    init();

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT' || !session) router.replace('/login');
    });
    return () => listener?.subscription?.unsubscribe();
  }, [router]);

  const handleLogout = async () => {
    const supabase = getSupabaseBrowserClient();
    if (supabase) await supabase.auth.signOut();
    router.push('/login');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F0F3F8] flex items-center justify-center">
        <div className="text-center space-y-3">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[#071D36]">
            <i className="fa-solid fa-spinner fa-spin text-[#2687B4] text-2xl" />
          </div>
          <p className="text-sm text-[#52657A]">Loading admin dashboard…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-[#F0F3F8] overflow-hidden">
      {/* Sidebar */}
      <div className="hidden lg:flex flex-col w-60 bg-[#071D36] flex-shrink-0 h-full">
        <div className="flex items-center px-5 h-16 border-b border-white/8 flex-shrink-0">
          <Link href="/" className="relative w-[120px] h-[36px]">
            <Image src="/veltrix-logo.png" alt="VELTRIX" fill className="object-contain object-left brightness-0 invert" priority />
          </Link>
        </div>

        <div className="px-3 py-3 border-b border-white/8">
          <div className="flex items-center gap-2.5 px-3 py-2">
            <div className="w-8 h-8 rounded-full bg-[#2687B4] flex items-center justify-center text-white text-sm font-bold flex-shrink-0">
              {admin?.displayName?.[0]?.toUpperCase() || 'A'}
            </div>
            <div className="min-w-0">
              <p className="text-white text-xs font-semibold truncate">{admin?.displayName || 'Admin'}</p>
              <p className="text-white/40 text-[10px] capitalize">{admin?.role || 'admin'}</p>
            </div>
          </div>
        </div>

        <nav className="flex-1 sidebar-scroll px-3 py-4 space-y-5">
          {NAV.map(group => (
            <div key={group.section}>
              <p className="text-white/25 text-[10px] font-semibold uppercase tracking-widest px-3 mb-1.5">{group.section}</p>
              <div className="space-y-0.5">
                {group.items.map(item => {
                  const active = pathname === item.href;
                  return (
                    <Link key={item.href} href={item.href}
                      className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                        active ? 'bg-[#2687B4] text-white' : 'text-white/60 hover:text-white hover:bg-white/8'
                      }`}>
                      <i className={`${item.icon} w-4 text-center flex-shrink-0 text-sm`} />
                      {item.label}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="p-3 border-t border-white/8 space-y-1">
          <Link href="/dashboard" className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-white/60 hover:text-white hover:bg-white/8 transition-all">
            <i className="fa-solid fa-arrow-left w-4 text-center" />
            Customer Dashboard
          </Link>
          <button onClick={handleLogout} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-white/60 hover:text-white hover:bg-white/8 transition-all">
            <i className="fa-solid fa-arrow-right-from-bracket w-4 text-center" />
            Sign Out
          </button>
        </div>
      </div>

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <header className="h-14 bg-white border-b border-[#e4e9f0] flex items-center px-5 gap-4 flex-shrink-0">
          <div className="flex-1">
            <p className="text-xs text-[#52657A]">
              <span className="font-semibold text-[#071D36]">VELTRIX</span>
              <span className="mx-1.5 text-[#c8d3de]">/</span>
              Admin Dashboard
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs text-[#52657A]">
            <span className="w-2 h-2 rounded-full bg-green-500" />
            {admin?.displayName}
          </div>
        </header>
        <main className="flex-1 overflow-y-auto px-5 py-5">{children}</main>
      </div>
    </div>
  );
}
