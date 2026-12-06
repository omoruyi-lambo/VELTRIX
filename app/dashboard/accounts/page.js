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

function formatMinor(amountMinor, currencyCode) {
  if (amountMinor === null || amountMinor === undefined) return null;
  const places  = { JPY: 0 }[currencyCode] ?? 2;
  const divisor = Math.pow(10, places);
  const symbol  = CURRENCY_META[currencyCode]?.symbol || currencyCode;
  return `${symbol}${(amountMinor / divisor).toLocaleString('en-GB', { minimumFractionDigits: places, maximumFractionDigits: places })}`;
}

function BalanceBlock({ label, amountMinor, currencyCode, pending = false }) {
  if (amountMinor === null || amountMinor === undefined) return null;
  const formatted = formatMinor(amountMinor, currencyCode);
  return (
    <div className="bg-[#F0F3F8] rounded-xl p-3 flex flex-col gap-0.5">
      <p className="text-[10px] text-[#52657A] uppercase tracking-wider font-medium">{label}</p>
      <p className={`text-base font-bold ${pending ? 'text-amber-700' : 'text-[#071D36]'}`}>
        {formatted}
      </p>
    </div>
  );
}

export default function AccountsPage() {
  const [accounts, setAccounts] = useState([]);
  const [loading,  setLoading]  = useState(true);
  const [profile,  setProfile]  = useState(null);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) { setLoading(false); return; }

    async function load() {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { setLoading(false); return; }

      const [{ data: accts }, { data: prof }] = await Promise.all([
        supabase
          .from('financial_accounts')
          .select(`
            id, account_number, account_reference, account_type, currency_code,
            status, kyc_status, account_holder, display_name, masked_number,
            sort_code, iban, bic, provider_account_id, created_at,
            account_limits (transfer_daily_minor, withdrawal_daily_minor, deposit_daily_minor, currency_code),
            balance_snapshots (available_minor, pending_minor, booked_minor, snapshot_at, source)
          `)
          .eq('user_id', session.user.id)
          .order('created_at', { ascending: false }),
        supabase.from('profiles').select('first_name, last_name').eq('id', session.user.id).single(),
      ]);

      setAccounts(accts || []);
      setProfile(prof || {});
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

      {/* Info notice */}
      <div className="flex items-start gap-3 bg-[#DCECF7] border border-[#b8d8ef] rounded-xl p-4 text-sm text-[#1a5a82]">
        <i className="fa-solid fa-circle-info mt-0.5 flex-shrink-0 text-sm" />
        <span>
          Balances are sourced exclusively from our authorised banking provider and updated in real time once your account is active.
          Contact support if you have questions about your account status.
        </span>
      </div>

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
            description="Your VELTRIX accounts will appear here once your account setup has been completed by our onboarding team."
            actionHref="/dashboard/support"
            actionLabel="Contact Support"
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          {accounts.map((acc) => {
            const meta      = CURRENCY_META[acc.currency_code] || {};
            const latestBal = acc.balance_snapshots?.[0] || null;
            const limits    = acc.account_limits;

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
                      {acc.account_number || acc.masked_number || '•••• •••• •••• ••••'}
                    </p>
                    {acc.account_holder && (
                      <p className="text-white/50 text-xs mt-1">{acc.account_holder}</p>
                    )}
                  </div>
                </div>

                {/* Card body */}
                <div className="px-6 py-5 space-y-4">

                  {/* Balances */}
                  {latestBal ? (
                    <div>
                      <p className="text-xs font-semibold text-[#52657A] uppercase tracking-wider mb-2">Balances</p>
                      <div className="grid grid-cols-3 gap-2">
                        <BalanceBlock label="Available" amountMinor={latestBal.available_minor} currencyCode={acc.currency_code} />
                        <BalanceBlock label="Pending"   amountMinor={latestBal.pending_minor}   currencyCode={acc.currency_code} pending />
                        <BalanceBlock label="Booked"    amountMinor={latestBal.booked_minor}    currencyCode={acc.currency_code} />
                      </div>
                      <p className="text-[10px] text-[#a0aab4] mt-1.5 flex items-center gap-1">
                        <i className="fa-solid fa-clock text-[8px]" />
                        Updated {new Date(latestBal.snapshot_at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                        {latestBal.source === 'provider' && <span className="ml-1 text-green-600 font-semibold">· Provider verified</span>}
                      </p>
                    </div>
                  ) : (
                    <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-700 flex items-start gap-2">
                      <i className="fa-solid fa-triangle-exclamation mt-0.5 flex-shrink-0" />
                      <span>Balance will be available once your account is active and connected to our banking provider.</span>
                    </div>
                  )}

                  {/* Account details */}
                  <div className="space-y-2">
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
                      <span className={`font-semibold ${
                        acc.kyc_status === 'verified' ? 'text-green-600' :
                        acc.kyc_status === 'pending'  ? 'text-amber-600' :
                        'text-[#52657A]'
                      }`}>
                        {acc.kyc_status?.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase()) || 'Not started'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#52657A]">Opened</span>
                      <span className="text-[#071D36]">{new Date(acc.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
                    </div>
                  </div>

                  {/* Limits (if set) */}
                  {limits && (limits.transfer_daily_minor > 0 || limits.withdrawal_daily_minor > 0) && (
                    <div className="bg-[#F0F3F8] rounded-xl p-3 text-xs space-y-1.5">
                      <p className="font-semibold text-[#52657A] uppercase tracking-wider text-[10px]">Daily Limits</p>
                      {limits.transfer_daily_minor > 0 && (
                        <div className="flex justify-between">
                          <span className="text-[#52657A]">Transfer</span>
                          <span className="font-semibold text-[#071D36]">{formatMinor(limits.transfer_daily_minor, acc.currency_code)}</span>
                        </div>
                      )}
                      {limits.withdrawal_daily_minor > 0 && (
                        <div className="flex justify-between">
                          <span className="text-[#52657A]">Withdrawal</span>
                          <span className="font-semibold text-[#071D36]">{formatMinor(limits.withdrawal_daily_minor, acc.currency_code)}</span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Not provider active notice */}
                  {!acc.provider_account_id && acc.status === 'pending' && (
                    <div className="flex items-start gap-2 text-xs text-[#52657A] bg-[#F0F3F8] rounded-xl p-3">
                      <i className="fa-solid fa-clock text-[#2687B4] mt-0.5 flex-shrink-0" />
                      <span>Account is pending activation by our banking provider. You will be notified when it is ready.</span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Support link */}
      <div className="flex items-center justify-center pt-2">
        <Link href="/dashboard/support" className="inline-flex items-center gap-2 text-sm text-[#52657A] hover:text-[#071D36] transition-colors">
          <i className="fa-solid fa-headset text-xs text-[#2687B4]" />
          Questions about your accounts? Chat with support
        </Link>
      </div>
    </div>
  );
}
