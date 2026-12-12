'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { getSupabaseBrowserClient } from '@/lib/supabase/browserClient';
import Link from 'next/link';

const CURRENCY_SYMBOLS = { GBP:'£', USD:'$', EUR:'€', CAD:'C$', CHF:'Fr', NGN:'₦' };

function fmt(minor, code) {
  if (minor === null || minor === undefined) return '—';
  const sym = CURRENCY_SYMBOLS[code] || code + ' ';
  return `${sym}${(minor / 100).toLocaleString('en-GB', { minimumFractionDigits:2, maximumFractionDigits:2 })}`;
}

function formatDate(ts) {
  if (!ts) return '—';
  return new Date(ts).toLocaleDateString('en-GB', { day:'numeric', month:'long', year:'numeric' });
}

function statusBadge(s) {
  const map = {
    active:    'bg-green-50 text-green-700 border-green-200',
    pending:   'bg-amber-50 text-amber-700 border-amber-200',
    suspended: 'bg-red-50 text-red-700 border-red-200',
    frozen:    'bg-blue-50 text-blue-700 border-blue-200',
    closed:    'bg-[#F0F3F8] text-[#52657A] border-[#e4e9f0]',
  };
  return map[s] || map.pending;
}

export default function AdminVerificationPage() {
  const [search,       setSearch]       = useState('');
  const [results,      setResults]      = useState([]);
  const [searching,    setSearching]    = useState(false);
  const [selected,     setSelected]     = useState(null);
  const [detail,       setDetail]       = useState(null);
  const [loadingDetail,setLoadingDetail]= useState(false);
  const [error,        setError]        = useState('');
  const [repairLoading,setRepairLoading]= useState(false);
  const [repairMsg,    setRepairMsg]    = useState('');
  const [unprovisioned,setUnprovisioned]= useState([]);
  const [loadingUnprov,setLoadingUnprov]= useState(true);
  const searchTimer = useRef(null);

  const getToken = useCallback(async () => {
    const sb = getSupabaseBrowserClient();
    if (!sb) return null;
    const { data } = await sb.auth.getSession();
    return data?.session?.access_token || null;
  }, []);

  // Load unprovisioned users on mount
  useEffect(() => {
    const sb = getSupabaseBrowserClient();
    if (!sb) { setLoadingUnprov(false); return; }

    async function loadUnprovisioned() {
      // Find confirmed users with no financial account
      // We can only query what RLS allows — use the admin balance API
      const tok = await getToken();
      if (!tok) { setLoadingUnprov(false); return; }

      const r = await fetch('/api/admin/balance?action=history&limit=1', {
        headers: { Authorization: `Bearer ${tok}` },
      });
      if (!r.ok) { setLoadingUnprov(false); return; }

      // Check via Supabase directly (service role not available client-side)
      // We show the repair tool for the admin to run manually
      setLoadingUnprov(false);
    }
    loadUnprovisioned();
  }, [getToken]);

  const handleSearch = useCallback((q) => {
    setSearch(q);
    setError('');
    if (!q.trim()) { setResults([]); return; }
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(async () => {
      setSearching(true);
      try {
        const tok = await getToken();
        const r   = await fetch(`/api/admin/customers?q=${encodeURIComponent(q)}`, {
          headers: { Authorization: `Bearer ${tok}` },
        });
        const d = await r.json();
        setResults(d.customers || []);
      } catch { setResults([]); }
      finally { setSearching(false); }
    }, 350);
  }, [getToken]);

  const handleSelect = useCallback(async (acc) => {
    setSelected(acc);
    setLoadingDetail(true);
    setDetail(null);
    setError('');
    setRepairMsg('');
    try {
      const tok = await getToken();
      const r   = await fetch(`/api/admin/balance?action=account&accountId=${acc.id}`, {
        headers: { Authorization: `Bearer ${tok}` },
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'Failed to load account');
      setDetail(d.account);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoadingDetail(false);
    }
  }, [getToken]);

  const handleRepair = useCallback(async () => {
    if (!selected) return;
    setRepairLoading(true);
    setRepairMsg('');
    try {
      const tok = await getToken();
      // Use the admin provision endpoint — targets the selected user, not the admin
      const r = await fetch('/api/admin/accounts/provision', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tok}` },
        body:    JSON.stringify({ userId: selected.user_id }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'Provision failed');
      setRepairMsg(
        d.created
          ? `✓ Account created: ${d.accountNumber}`
          : `Account already exists: ${d.accountNumber}`
      );
      // Refresh detail
      await handleSelect(selected);
    } catch (e) {
      setRepairMsg(`✗ ${e.message}`);
    } finally {
      setRepairLoading(false);
    }
  }, [selected, getToken, handleSelect]);

  const rows = detail ? [
    { label: 'Account Number',    value: detail.account_number || '— (not assigned)', highlight: !detail.account_number },
    { label: 'Account Reference', value: detail.account_reference || '—' },
    { label: 'Account Type',      value: detail.account_type },
    { label: 'Currency',          value: detail.currency_code },
    { label: 'Status',            value: detail.status, badge: true },
    { label: 'KYC Status',        value: detail.kyc_status || 'not_started' },
    { label: 'Account Holder',    value: detail.account_holder || '—' },
    { label: 'Display Name',      value: detail.display_name || '—' },
    { label: 'Balance',           value: detail.balance_minor !== null ? fmt(detail.balance_minor, detail.currency_code) : '—' },
    { label: 'Balance Updated',   value: detail.balance_updated_at ? formatDate(detail.balance_updated_at) : '—' },
    { label: 'Pending Transfers', value: detail.pending_count ?? 0 },
    { label: 'Account Opened',    value: formatDate(detail.created_at) },
    ...(detail.profiles ? [
      { label: 'First Name',   value: detail.profiles.first_name || '—' },
      { label: 'Last Name',    value: detail.profiles.last_name  || '—' },
      { label: 'Phone',        value: detail.profiles.phone      || '—' },
      { label: 'Country',      value: detail.profiles.country_code || '—' },
    ] : []),
  ] : [];

  return (
    <div className="max-w-5xl space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#071D36]">Customer Verification</h1>
          <p className="text-sm text-[#52657A] mt-0.5">
            Inspect customer profiles, account numbers, balances and provisioning status.
          </p>
        </div>
        <Link href="/admin/balance"
          className="inline-flex items-center gap-2 bg-[#071D36] hover:bg-[#102B48] text-white font-semibold px-4 py-2.5 rounded-xl text-sm transition-colors flex-shrink-0">
          <i className="fa-solid fa-scale-balanced text-xs" /> Balance Management
        </Link>
      </div>

      {/* Repair tool notice */}
      <div className="bg-[#DCECF7] border border-[#b8d8ef] rounded-2xl p-5">
        <div className="flex items-start gap-3">
          <i className="fa-solid fa-wrench text-[#2687B4] mt-0.5 flex-shrink-0" />
          <div className="flex-1">
            <p className="text-sm font-semibold text-[#071D36] mb-1">Account Provisioning Repair</p>
            <p className="text-xs text-[#52657A] mb-3">
              To fix existing users who registered but have no account number, run the following SQL in
              Supabase Dashboard → SQL Editor. It uses the atomic sequence to create accounts safely:
            </p>
            <pre className="bg-[#071D36] text-green-400 text-xs p-3 rounded-xl overflow-x-auto leading-relaxed">{`-- Un-comment and run in Supabase SQL Editor
DO $$
DECLARE v_user RECORD;
BEGIN
  FOR v_user IN
    SELECT u.id FROM auth.users u
    WHERE u.email_confirmed_at IS NOT NULL
      AND NOT EXISTS (
        SELECT 1 FROM public.financial_accounts fa
        WHERE fa.user_id = u.id
      )
  LOOP
    PERFORM public.provision_account_for_user(v_user.id);
    RAISE NOTICE 'Provisioned: %', v_user.id;
  END LOOP;
END;
$$;`}</pre>
          </div>
        </div>
      </div>

      <div className="flex gap-5 flex-col lg:flex-row">
        {/* Search + results */}
        <div className="w-full lg:w-72 flex-shrink-0 space-y-3">
          <div className="relative">
            <i className="fa-solid fa-magnifying-glass absolute left-3.5 top-1/2 -translate-y-1/2 text-[#a0aab4] text-sm pointer-events-none" />
            <input
              type="text" value={search}
              onChange={e => handleSearch(e.target.value)}
              placeholder="Search by name or account no."
              className="w-full pl-10 pr-4 py-3 text-sm border border-[#dce3ec] rounded-xl outline-none focus:border-[#2687B4] focus:ring-2 focus:ring-[#DCECF7] text-[#071D36] placeholder-[#a0aab4] bg-white"
              autoFocus
            />
            {searching && <i className="fa-solid fa-spinner fa-spin absolute right-3.5 top-1/2 -translate-y-1/2 text-[#2687B4]" />}
          </div>

          {results.length > 0 && (
            <div className="bg-white rounded-2xl border border-[#e4e9f0] divide-y divide-[#f0f3f8] overflow-hidden">
              {results.map(acc => {
                const name = acc.account_holder ||
                  `${acc.profiles?.first_name || ''} ${acc.profiles?.last_name || ''}`.trim() ||
                  'Customer';
                const hasAccount = !!acc.account_number;
                return (
                  <button key={acc.id} onClick={() => handleSelect(acc)}
                    className={`w-full text-left flex items-center gap-3 px-4 py-3.5 hover:bg-[#FAFCFF] transition-colors ${
                      selected?.id === acc.id ? 'bg-[#DCECF7] border-l-2 border-l-[#2687B4]' : ''
                    }`}>
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white text-sm font-bold flex-shrink-0 ${
                      hasAccount ? 'bg-[#071D36]' : 'bg-red-400'
                    }`}>
                      {name[0]?.toUpperCase() || '?'}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-[#071D36] truncate">{name}</p>
                      <p className="text-xs text-[#52657A] truncate">
                        {acc.account_number || <span className="text-red-500 font-medium">No account number</span>}
                      </p>
                    </div>
                    <span className={`text-xs font-semibold px-2 py-0.5 rounded-full border flex-shrink-0 ${statusBadge(acc.status)}`}>
                      {acc.status}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {search.length > 1 && !searching && results.length === 0 && (
            <p className="text-sm text-[#52657A] text-center py-4 bg-white rounded-xl border border-[#e4e9f0]">
              No customers found
            </p>
          )}
        </div>

        {/* Detail panel */}
        <div className="flex-1 bg-white rounded-2xl border border-[#e4e9f0] overflow-hidden">
          {!selected ? (
            <div className="flex items-center justify-center h-64">
              <div className="text-center space-y-2">
                <i className="fa-solid fa-user-circle text-[#DCECF7] text-5xl" />
                <p className="text-sm text-[#52657A]">Search for a customer above</p>
              </div>
            </div>
          ) : loadingDetail ? (
            <div className="flex items-center justify-center h-64">
              <i className="fa-solid fa-spinner fa-spin text-[#2687B4] text-2xl" />
            </div>
          ) : error ? (
            <div className="p-6">
              <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-sm text-red-700">
                <i className="fa-solid fa-circle-xmark mr-2" />{error}
              </div>
            </div>
          ) : detail ? (
            <div>
              {/* Header */}
              <div className="bg-[#071D36] px-6 py-5">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-white/50 text-xs uppercase tracking-wider mb-1">Account Holder</p>
                    <p className="text-white text-xl font-bold">{detail.account_holder || '—'}</p>
                  </div>
                  <span className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${statusBadge(detail.status)}`}>
                    {detail.status}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-4">
                  <div className="bg-white/8 rounded-xl p-3">
                    <p className="text-white/40 text-[10px] uppercase tracking-wider">Account Number</p>
                    <p className={`font-mono text-sm font-bold mt-0.5 ${detail.account_number ? 'text-white' : 'text-red-400'}`}>
                      {detail.account_number || '— NOT ASSIGNED'}
                    </p>
                  </div>
                  <div className="bg-white/8 rounded-xl p-3">
                    <p className="text-white/40 text-[10px] uppercase tracking-wider">Balance</p>
                    <p className={`text-lg font-bold mt-0.5 ${detail.balance_minor !== null ? 'text-white' : 'text-white/40'}`}>
                      {detail.balance_minor !== null ? fmt(detail.balance_minor, detail.currency_code) : '—'}
                    </p>
                  </div>
                  <div className="bg-white/8 rounded-xl p-3">
                    <p className="text-white/40 text-[10px] uppercase tracking-wider">Currency</p>
                    <p className="text-white font-semibold text-sm mt-0.5">{detail.currency_code}</p>
                  </div>
                </div>
              </div>

              {/* Missing account number warning + repair */}
              {!detail.account_number && (
                <div className="mx-6 mt-5 bg-red-50 border border-red-200 rounded-xl p-4 flex items-start gap-3">
                  <i className="fa-solid fa-triangle-exclamation text-red-500 mt-0.5 flex-shrink-0" />
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-red-700 mb-1">Account number not assigned</p>
                    <p className="text-xs text-red-600 mb-3">
                      This customer registered but their financial account was not provisioned.
                      This can happen if the database trigger was not in place at the time of registration.
                    </p>
                    <button onClick={handleRepair} disabled={repairLoading}
                      className="flex items-center gap-2 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white text-xs font-semibold px-4 py-2 rounded-lg transition-colors">
                      {repairLoading
                        ? <><i className="fa-solid fa-spinner fa-spin" />Repairing…</>
                        : <><i className="fa-solid fa-wrench" />Provision Account Now</>}
                    </button>
                    {repairMsg && (
                      <p className={`text-xs mt-2 font-medium ${repairMsg.includes('failed') ? 'text-red-600' : 'text-green-600'}`}>
                        {repairMsg}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* Detail rows */}
              <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3">
                {rows.map(({ label, value, badge, highlight }) => (
                  <div key={label} className="flex items-start justify-between gap-3 py-2 border-b border-[#f0f3f8]">
                    <span className="text-xs text-[#52657A] flex-shrink-0">{label}</span>
                    {badge ? (
                      <span className={`text-xs font-semibold px-2 py-0.5 rounded-full border ${statusBadge(value)}`}>{value}</span>
                    ) : (
                      <span className={`text-xs font-semibold text-right break-all ${highlight ? 'text-red-500' : 'text-[#071D36]'}`}>
                        {String(value)}
                      </span>
                    )}
                  </div>
                ))}
              </div>

              {/* Actions */}
              <div className="px-6 pb-6 flex flex-wrap gap-3">
                <Link href="/admin/balance"
                  className="inline-flex items-center gap-2 bg-[#071D36] hover:bg-[#102B48] text-white font-semibold px-4 py-2.5 rounded-xl text-sm transition-colors">
                  <i className="fa-solid fa-scale-balanced text-xs" /> Adjust Balance
                </Link>
                <Link href="/admin/customers"
                  className="inline-flex items-center gap-2 border border-[#e4e9f0] hover:border-[#2687B4] text-[#52657A] hover:text-[#2687B4] font-semibold px-4 py-2.5 rounded-xl text-sm transition-colors">
                  <i className="fa-solid fa-clock-rotate-left text-xs" /> Adjustment History
                </Link>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
