'use client';

import { useEffect, useState } from 'react';
import PageHeader from '@/components/dashboard/PageHeader';
import EmptyState from '@/components/dashboard/EmptyState';
import { getSupabaseBrowserClient } from '@/lib/supabase/browserClient';
import Link from 'next/link';

const CURRENCY_META = {
  GBP: { label: 'British Pound',     flag: '🇬🇧', symbol: '£' },
  USD: { label: 'US Dollar',         flag: '🇺🇸', symbol: '$' },
  EUR: { label: 'Euro',              flag: '🇪🇺', symbol: '€' },
  CAD: { label: 'Canadian Dollar',   flag: '🇨🇦', symbol: 'C$' },
  CHF: { label: 'Swiss Franc',       flag: '🇨🇭', symbol: 'Fr' },
  NGN: { label: 'Nigerian Naira',    flag: '🇳🇬', symbol: '₦' },
  AUD: { label: 'Australian Dollar', flag: '🇦🇺', symbol: 'A$' },
  SGD: { label: 'Singapore Dollar',  flag: '🇸🇬', symbol: 'S$' },
};

function statusBadge(status) {
  const map = {
    active:    'bg-green-50 text-green-700 border-green-200',
    pending:   'bg-amber-50 text-amber-700 border-amber-200',
    suspended: 'bg-red-50 text-red-700 border-red-200',
    frozen:    'bg-blue-50 text-blue-700 border-blue-200',
    closed:    'bg-[#F0F3F8] text-[#52657A] border-[#e4e9f0]',
  };
  return map[status] || map.closed;
}

function fmt(minor, code) {
  if (minor === null || minor === undefined) return null;
  const sym = CURRENCY_META[code]?.symbol || code + ' ';
  return `${sym}${(minor / 100).toLocaleString('en-GB', { minimumFractionDigits:2, maximumFractionDigits:2 })}`;
}

export default function AccountsPage() {
  const [accounts,     setAccounts]     = useState([]);
  const [simBalances,  setSimBalances]  = useState({});
  const [loading,      setLoading]      = useState(true);
  const [profile,      setProfile]      = useState(null);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) { setLoading(false); return; }

    async function load() {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { setLoading(false); return; }
      const tok = session.access_token;

      // Ensure account exists first — synchronous so number is ready
      await fetch('/api/account/setup', {
        method:  'POST',
        headers: { Authorization: `Bearer ${tok}` },
      }).catch(() => {});

      const [{ data: accts }, { data: prof }] = await Promise.all([
        supabase
          .from('financial_accounts')
          .select(`
            id, account_number, account_reference, account_type, currency_code,
            status, kyc_status, account_holder, display_name,
            sort_code, iban, bic, provider_account_id, created_at,
            account_limits (transfer_daily_minor, withdrawal_daily_minor, deposit_daily_minor, currency_code)
          `)
          .eq('user_id', session.user.id)
          .order('created_at', { ascending: false }),
        supabase.from('profiles').select('first_name, last_name').eq('id', session.user.id).single(),
      ]);

      setAccounts(accts || []);
      setProfile(prof || {});

      // Load internal ledger balances for each account
      const balMap = {};
      await Promise.all((accts || []).map(async acc => {
        const r = await fetch(`/api/transfers/balance?accountId=${acc.id}`, {
          headers: { Authorization: `Bearer ${tok}` },
        });
        const d = await r.json().catch(() => ({}));
        balMap[acc.id] = d.balance ?? null;
      }));
      setSimBalances(balMap);

      setLoading(false);
    }
    load();
  }, []);

  const holderName = profile
    ? `${profile.first_name || ''} ${profile.last_name || ''}`.trim() || 'Account Holder'
    : 'Account Holder';

  return (
    <div className="max-w-5xl space-y-7">
      <PageHeader
        icon="fa-solid fa-wallet"
        title="My Accounts"
        subtitle="View your VELTRIX account details and balances."
        breadcrumb={[{ label: 'My Accounts' }]}
      />

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 animate-pulse">
          {[...Array(2)].map((_, i) => (
            <div key={i} className="h-72 bg-white rounded-2xl border border-[#e4e9f0]" />
          ))}
        </div>
      ) : accounts.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#e4e9f0] border-dashed">
          <EmptyState
            icon="fa-solid fa-wallet"
            title="No accounts yet"
            description="Your VELTRIX account is being set up. Please check back shortly or contact support."
            actionHref="/dashboard/support"
            actionLabel="Contact Support"
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          {accounts.map((acc) => {
            const meta   = CURRENCY_META[acc.currency_code] || {};
            const bal    = simBalances[acc.id];
            const limits = acc.account_limits;

            return (
              <div key={acc.id} className="bg-white rounded-2xl border border-[#e4e9f0] hover:shadow-md transition-all overflow-hidden">

                {/* Card header */}
                <div className="bg-[#071D36] px-6 py-5">
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <span className="text-3xl">{meta.flag || '🏦'}</span>
                      <div>
                        <p className="text-white font-bold text-base">
                          {acc.display_name || `${meta.label || acc.currency_code} Account`}
                        </p>
                        <p className="text-white/50 text-xs mt-0.5">
                          {acc.account_type?.charAt(0).toUpperCase() + acc.account_type?.slice(1)} · {acc.currency_code}
                        </p>
                      </div>
                    </div>
                    <span className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${statusBadge(acc.status)}`}>
                      {acc.status?.charAt(0).toUpperCase() + acc.status?.slice(1)}
                    </span>
                  </div>

                  {/* Account number */}
                  <div className="bg-white/8 border border-white/10 rounded-xl px-4 py-3">
                    <p className="text-white/40 text-[10px] uppercase tracking-wider mb-1">Account Number</p>
                    <p className="text-white font-mono text-sm tracking-widest font-semibold">
                      {acc.account_number || acc.account_reference || '—'}
                    </p>
                    <p className="text-white/50 text-xs mt-1">
                      {acc.account_holder || holderName}
                    </p>
                  </div>
                </div>

                {/* Card body */}
                <div className="px-6 py-5 space-y-4">

                  {/* Balance */}
                  {bal !== null && bal !== undefined ? (
                    <div className="bg-[#F0F3F8] rounded-xl p-4">
                      <p className="text-xs font-medium text-[#52657A] uppercase tracking-wider mb-1">Available Balance</p>
                      <p className="text-2xl font-bold text-[#071D36]">{fmt(bal, acc.currency_code)}</p>
                    </div>
                  ) : (
                    <div className="bg-[#F0F3F8] rounded-xl p-4 text-xs text-[#52657A] flex items-center gap-2">
                      <i className="fa-solid fa-clock text-[#2687B4] flex-shrink-0" />
                      Balance will be available shortly.
                    </div>
                  )}

                  {/* Account details */}
                  <div className="space-y-2.5">
                    {acc.sort_code && (
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#52657A]">Sort Code</span>
                        <span className="font-mono font-semibold text-[#071D36]">{acc.sort_code}</span>
                      </div>
                    )}
                    {acc.iban && (
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#52657A]">IBAN</span>
                        <span className="font-mono font-semibold text-[#071D36] text-[11px]">{acc.iban}</span>
                      </div>
                    )}
                    {acc.bic && (
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#52657A]">BIC/SWIFT</span>
                        <span className="font-mono font-semibold text-[#071D36]">{acc.bic}</span>
                      </div>
                    )}
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#52657A]">Account Holder</span>
                      <span className="font-semibold text-[#071D36]">{acc.account_holder || holderName}</span>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#52657A]">KYC Status</span>
                      <span className={`font-semibold capitalize ${
                        acc.kyc_status === 'verified' ? 'text-green-600' :
                        acc.kyc_status === 'pending'  ? 'text-amber-600' :
                        'text-[#52657A]'
                      }`}>
                        {(acc.kyc_status || 'Not started').replace('_', ' ')}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#52657A]">Opened</span>
                      <span className="text-[#071D36]">
                        {new Date(acc.created_at).toLocaleDateString('en-GB', { day:'numeric', month:'long', year:'numeric' })}
                      </span>
                    </div>
                  </div>

                  {/* Limits (if set) */}
                  {limits && (limits.transfer_daily_minor > 0 || limits.withdrawal_daily_minor > 0) && (
                    <div className="bg-[#F0F3F8] rounded-xl p-3 text-xs space-y-1.5">
                      <p className="font-semibold text-[#52657A] uppercase tracking-wider text-[10px]">Daily Limits</p>
                      {limits.transfer_daily_minor > 0 && (
                        <div className="flex justify-between">
                          <span className="text-[#52657A]">Transfer</span>
                          <span className="font-semibold text-[#071D36]">{fmt(limits.transfer_daily_minor, acc.currency_code)}</span>
                        </div>
                      )}
                      {limits.withdrawal_daily_minor > 0 && (
                        <div className="flex justify-between">
                          <span className="text-[#52657A]">Withdrawal</span>
                          <span className="font-semibold text-[#071D36]">{fmt(limits.withdrawal_daily_minor, acc.currency_code)}</span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* CTA */}
                  <Link
                    href="/dashboard/transfers"
                    className="flex items-center justify-center gap-2 w-full bg-[#071D36] hover:bg-[#102B48] text-white text-sm font-semibold py-2.5 rounded-xl transition-colors"
                  >
                    <i className="fa-solid fa-arrow-right-arrow-left text-xs" />
                    Send Money
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="flex items-center justify-center pt-2">
        <Link href="/dashboard/support" className="inline-flex items-center gap-2 text-sm text-[#52657A] hover:text-[#071D36] transition-colors">
          <i className="fa-solid fa-headset text-xs text-[#2687B4]" />
          Need help with your account?
        </Link>
      </div>
    </div>
  );
}
