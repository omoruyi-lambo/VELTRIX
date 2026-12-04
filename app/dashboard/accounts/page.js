'use client';

import { useEffect, useState } from 'react';
import PageHeader from '@/components/dashboard/PageHeader';
import EmptyState from '@/components/dashboard/EmptyState';
import { getSupabaseBrowserClient } from '@/lib/supabase/browserClient';

const CURRENCY_META = {
  GBP: { label: 'British Pound',    flag: '🇬🇧', color: 'bg-blue-50 text-blue-700 border-blue-200' },
  USD: { label: 'US Dollar',        flag: '🇺🇸', color: 'bg-green-50 text-green-700 border-green-200' },
  EUR: { label: 'Euro',             flag: '🇪🇺', color: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  CAD: { label: 'Canadian Dollar',  flag: '🇨🇦', color: 'bg-red-50 text-red-700 border-red-200' },
};

export default function AccountsPage() {
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) { setLoading(false); return; }

    async function load() {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { setLoading(false); return; }
      const { data } = await supabase
        .from('account_metadata')
        .select('*')
        .eq('user_id', session.user.id)
        .order('created_at', { ascending: false });
      setAccounts(data || []);
      setLoading(false);
    }
    load();
  }, []);

  return (
    <div className="max-w-5xl space-y-7">
      <PageHeader
        icon="fa-solid fa-wallet"
        title="My Accounts"
        subtitle="View and manage your VELTRIX accounts."
        breadcrumb={[{ label: 'My Accounts' }]}
      />

      {/* Info notice */}
      <div className="flex items-start gap-3 bg-[#DCECF7] border border-[#b8d8ef] rounded-xl p-4 text-sm text-[#1a5a82]">
        <i className="fa-solid fa-circle-info mt-0.5 flex-shrink-0" />
        <span>
          Balances are managed exclusively by our authorised banking provider.
          Contact support to open a new account or if you have questions about your account status.
        </span>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 animate-pulse">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-44 bg-white rounded-2xl border border-[#e4e9f0]" />
          ))}
        </div>
      ) : accounts.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#e4e9f0] border-dashed">
          <EmptyState
            icon="fa-solid fa-wallet"
            title="No accounts found"
            description="Your VELTRIX accounts will appear here once your account setup has been completed by our onboarding team."
            actionHref="/dashboard/support"
            actionLabel="Contact Support"
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {accounts.map((acc) => {
            const meta = CURRENCY_META[acc.currency] || {};
            return (
              <div key={acc.id} className="bg-white rounded-2xl border border-[#e4e9f0] p-6 hover:shadow-md transition-all flex flex-col gap-4">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="text-3xl">{meta.flag || '🏦'}</div>
                    <div>
                      <p className="font-bold text-[#071D36]">{acc.account_name}</p>
                      <p className="text-xs text-[#52657A]">{meta.label || acc.currency}</p>
                    </div>
                  </div>
                  <span className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${
                    acc.status === 'active'
                      ? 'bg-green-50 text-green-700 border-green-200'
                      : acc.status === 'pending'
                      ? 'bg-amber-50 text-amber-700 border-amber-200'
                      : 'bg-[#F0F3F8] text-[#52657A] border-[#e4e9f0]'
                  }`}>
                    {acc.status.charAt(0).toUpperCase() + acc.status.slice(1)}
                  </span>
                </div>

                <div className="bg-[#F0F3F8] rounded-xl p-3">
                  <p className="text-xs text-[#52657A] mb-1">Account Number</p>
                  <p className="font-mono text-sm text-[#071D36] tracking-widest">
                    {acc.masked_number || '•••• •••• •••• ••••'}
                  </p>
                </div>

                <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-700 flex items-start gap-2">
                  <i className="fa-solid fa-triangle-exclamation mt-0.5 flex-shrink-0" />
                  Balance information is available through your authorised banking portal once active.
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
