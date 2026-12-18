'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { getSupabaseBrowserClient } from '@/lib/supabase/browserClient';
import Link from 'next/link';

const SYM = { GBP:'£', USD:'$', EUR:'€', CAD:'C$', CHF:'Fr', NGN:'₦' };
const fmt = (m, c) => m == null ? '—' : `${SYM[c]||c+' '}${(m/100).toLocaleString('en-GB',{minimumFractionDigits:2,maximumFractionDigits:2})}`;
const fmtDate = ts => ts ? new Date(ts).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}) : '—';
const badge = s => ({active:'bg-green-50 text-green-700 border-green-200',pending:'bg-amber-50 text-amber-700 border-amber-200',suspended:'bg-red-50 text-red-700 border-red-200',frozen:'bg-blue-50 text-blue-700 border-blue-200'})[s]||'bg-[#F0F3F8] text-[#52657A] border-[#e4e9f0]';

export default function AdminAccountsPage() {
  const [accounts,     setAccounts]     = useState([]);
  const [registeredCustomers, setRegisteredCustomers] = useState([]);
  const [loading,      setLoading]      = useState(true);
  const [search,       setSearch]       = useState('');
  const [selected,     setSelected]     = useState(null);
  const [provisioning, setProvisioning] = useState(null);
  const [provMsg,      setProvMsg]      = useState({});
  const timer = useRef(null);

  const getToken = useCallback(async () => {
    const sb = getSupabaseBrowserClient();
    if (!sb) return null;
    const { data } = await sb.auth.getSession();
    return data?.session?.access_token || null;
  }, []);

  const load = useCallback(async (q = '') => {
    setLoading(true);
    try {
      const tok = await getToken();
      const r = await fetch(`/api/admin/accounts/list${q ? `?q=${encodeURIComponent(q)}` : ''}`, {
        headers: { Authorization: `Bearer ${tok}` },
      });
      const d = await r.json();
      setAccounts(d.accounts || []);

      const customerResponse = await fetch(`/api/admin/customers?q=${encodeURIComponent(q)}&pageSize=100`, {
        headers: { Authorization: `Bearer ${tok}` },
      });
      const customerData = await customerResponse.json();
      setRegisteredCustomers(customerData.customers || []);
    } catch { setAccounts([]); }
    setLoading(false);
  }, [getToken]);

  useEffect(() => { load(); }, [load]);

  const handleSearch = v => { setSearch(v); clearTimeout(timer.current); timer.current = setTimeout(() => load(v), 350); };

  const provision = async acc => {
    setProvisioning(acc.id); setProvMsg(p => ({ ...p, [acc.id]: '' }));
    try {
      const tok = await getToken();
      const r = await fetch('/api/admin/accounts/provision', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tok}` },
        body: JSON.stringify({ userId: acc.user_id || acc.id }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      setProvMsg(p => ({ ...p, [acc.id]: d.created ? `✓ ${d.accountNumber}` : `✓ ${d.accountNumber}` }));
      await load(search);
    } catch (e) { setProvMsg(p => ({ ...p, [acc.id]: `✗ ${e.message}` })); }
    setProvisioning(null);
  };

  const [provisioningAll, setProvisioningAll] = useState(false);
  const [provAllMsg,      setProvAllMsg]      = useState('');

  const provisionAll = useCallback(async () => {
    setProvisioningAll(true);
    setProvAllMsg('');
    try {
      const tok = await getToken();
      // List all auth users and provision those without accounts
      const r = await fetch('/api/admin/accounts/provision-all', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tok}` },
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      setProvAllMsg(`Done — ${d.created} accounts created, ${d.existing} already existed`);
      await load(search);
    } catch (e) {
      setProvAllMsg(`Error: ${e.message}`);
    }
    setProvisioningAll(false);
  }, [getToken, load, search]);

  const noAcct  = registeredCustomers.filter(customer => customer.accounts.length === 0);
  const customerRows = registeredCustomers;
  const getName = a => a.name || a.account_holder || `${a.profile?.first_name||''} ${a.profile?.last_name||''}`.trim() || 'Customer';
  const getBal  = a => { const b = a.sim_balance; return b?.balance_minor ?? null; };

  return (
    <div className="space-y-6 max-w-6xl">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#071D36]">Customer Accounts</h1>
          <p className="text-sm text-[#52657A] mt-0.5">{loading ? 'Loading…' : `${registeredCustomers.length} registered customers · ${accounts.length} accounts · ${noAcct.length} need provisioning`}</p>
        </div>
        <Link href="/admin/balance" className="inline-flex items-center gap-2 bg-[#071D36] hover:bg-[#102B48] text-white font-semibold px-4 py-2.5 rounded-xl text-sm transition-colors">
          <i className="fa-solid fa-scale-balanced text-xs" /> Balance Management
        </Link>
      </div>

      {/* Diagnose + Provision all */}
      <div className="bg-[#DCECF7] border border-[#b8d8ef] rounded-2xl p-5 flex flex-col sm:flex-row items-start sm:items-center gap-4">
        <div className="flex-1">
          <p className="text-sm font-semibold text-[#14283D]">Missing customers from the list?</p>
          <p className="text-xs text-[#52657A] mt-0.5">
            If registered users are not appearing, their financial accounts may not have been created yet.
          </p>
          {provAllMsg && <p className={`text-xs font-semibold mt-2 ${provAllMsg.startsWith('Error') ? 'text-red-600' : 'text-green-700'}`}>{provAllMsg}</p>}
        </div>
        <div className="flex gap-2 flex-shrink-0 flex-wrap">
          <button onClick={async () => {
            const tok = await getToken();
            const r   = await fetch('/api/admin/accounts/diagnose', { headers: { Authorization: `Bearer ${tok}` } });
            const d   = await r.json();
            setProvAllMsg(`Diagnosis: ${d.recommendation || ''} | Profiles: ${d.profiles?.count ?? '?'} | Accounts: ${d.financialAccounts?.count ?? '?'} | Auth users: ${d.authAdmin?.userCount ?? '?'} (${d.authAdmin?.worked ? 'OK' : 'FAILED: ' + d.authAdmin?.error})`);
          }} className="flex items-center gap-1.5 border border-[#b8d8ef] hover:border-[#3B82A0] text-[#14283D] bg-white font-semibold px-4 py-2.5 rounded-xl text-sm transition-colors">
            <i className="fa-solid fa-stethoscope text-xs" /> Diagnose
          </button>
          <button onClick={provisionAll} disabled={provisioningAll}
            className="flex items-center gap-2 bg-[#14283D] hover:bg-[#263B50] disabled:opacity-50 text-white font-semibold px-5 py-2.5 rounded-xl text-sm transition-colors">
            {provisioningAll ? <><i className="fa-solid fa-spinner fa-spin text-xs" /> Working…</> : <><i className="fa-solid fa-users-gear text-xs" /> Provision All Users</>}
          </button>
        </div>
      </div>

      {/* Search */}
      <div className="relative">
        <i className="fa-solid fa-magnifying-glass absolute left-3.5 top-1/2 -translate-y-1/2 text-[#a0aab4] text-sm pointer-events-none" />
        <input type="text" value={search} onChange={e => handleSearch(e.target.value)}
          placeholder="Search by name or account number…"
          className="w-full pl-10 pr-4 py-3 text-sm border border-[#dce3ec] rounded-xl outline-none focus:border-[#2687B4] focus:ring-2 focus:ring-[#DCECF7] text-[#071D36] placeholder-[#a0aab4] bg-white" />
      </div>

      {/* Needs provisioning */}
      {!loading && noAcct.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 space-y-3">
          <p className="text-sm font-semibold text-amber-800 flex items-center gap-2">
            <i className="fa-solid fa-triangle-exclamation" />
            {noAcct.length} customer{noAcct.length > 1 ? 's' : ''} without an account number
          </p>
          {noAcct.map(acc => (
            <div key={acc.id} className="flex items-center justify-between gap-3 bg-white rounded-xl px-4 py-3 border border-amber-200">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#071D36] truncate">{getName(acc)}</p>
                <p className="text-xs text-[#52657A]">Registered {fmtDate(acc.registeredAt || acc.created_at)}</p>
              </div>
              <div className="flex items-center gap-3">
                {provMsg[acc.id] && <span className={`text-xs font-medium ${provMsg[acc.id].startsWith('✓') ? 'text-green-600' : 'text-red-600'}`}>{provMsg[acc.id]}</span>}
                <button onClick={() => provision(acc)} disabled={provisioning === acc.id}
                  className="flex items-center gap-1.5 bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors">
                  {provisioning === acc.id ? <><i className="fa-solid fa-spinner fa-spin" /> Working…</> : <><i className="fa-solid fa-wrench text-[9px]" /> Provision</>}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Customer table */}
      <div className="bg-white rounded-2xl border border-[#e4e9f0] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#f0f3f8] flex items-center justify-between">
          <p className="text-sm font-semibold text-[#071D36]">All Customers ({customerRows.length})</p>
          <p className="text-xs text-[#52657A]">Click a row to manage</p>
        </div>

        {loading ? (
          <div className="divide-y divide-[#f0f3f8]">
            {[...Array(6)].map((_,i) => (
              <div key={i} className="flex items-center gap-4 px-5 py-4 animate-pulse">
                <div className="w-9 h-9 rounded-full bg-[#F0F3F8] flex-shrink-0" />
                <div className="flex-1 space-y-2"><div className="h-4 bg-[#F0F3F8] rounded w-1/3" /><div className="h-3 bg-[#F0F3F8] rounded w-1/2" /></div>
                <div className="h-4 bg-[#F0F3F8] rounded w-28" />
                <div className="h-4 bg-[#F0F3F8] rounded w-20" />
              </div>
            ))}
          </div>
        ) : customerRows.length === 0 ? (
          <div className="text-center py-14">
            <i className="fa-solid fa-users text-[#DCECF7] text-5xl mb-3" />
            <p className="text-sm text-[#52657A]">No accounts found{search ? ` for "${search}"` : ''}.</p>
          </div>
        ) : (
          <div className="divide-y divide-[#f0f3f8]">
            {customerRows.map(customer => {
              const acc = customer.primaryAccount;
              const name = customer.name || getName(acc || customer);
              const bal = acc ? getBal(acc) : null;
              const isSelected = selected?.id === customer.id;
              return (
                <div key={customer.id}>
                  <button onClick={() => setSelected(isSelected ? null : { ...customer, selectedAccount: acc })}
                    className={`w-full flex items-center gap-4 px-5 py-4 hover:bg-[#FAFCFF] transition-colors text-left ${isSelected ? 'bg-[#DCECF7]' : ''}`}>
                    <div className="w-9 h-9 rounded-full bg-[#071D36] flex items-center justify-center text-white text-sm font-bold flex-shrink-0">
                      {name[0]?.toUpperCase() || 'C'}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-[#071D36] truncate">{name}</p>
                      <p className="text-xs text-[#52657A] font-mono">{acc?.account_number || 'No account provisioned'}</p>
                    </div>
                    <div className="hidden sm:block text-right flex-shrink-0">
                      <p className="text-sm font-bold text-[#071D36]">{bal !== null && acc ? fmt(bal, acc.currency_code) : '—'}</p>
                      <p className="text-xs text-[#52657A]">{acc?.currency_code || '—'}</p>
                    </div>
                    <span className={`text-xs font-semibold px-2.5 py-1 rounded-full border flex-shrink-0 ${badge(acc?.status || 'unprovisioned')}`}>{acc?.status || 'unprovisioned'}</span>
                    <span className={`text-xs font-semibold px-2 py-1 rounded-full border flex-shrink-0 ${acc.kyc_status === 'verified' ? 'bg-green-50 text-green-700 border-green-200' : 'bg-[#F0F3F8] text-[#52657A] border-[#e4e9f0]'}`}>
                      KYC: {acc?.kyc_status || 'pending'}
                    </span>
                    <i className={`fa-solid fa-chevron-down text-[#52657A] text-xs flex-shrink-0 transition-transform ${isSelected ? 'rotate-180' : ''}`} />
                  </button>

                  {/* Expanded row */}
                  {isSelected && (
                    <div className="px-5 pb-5 bg-[#FAFCFF] border-t border-[#DCECF7]">
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-4">
                        {[
                          { label:'Customer ID',     value: customer.id },
                          { label:'Email',           value: customer.email },
                          { label:'Account Number', value: acc?.account_number || 'Not provisioned' },
                          { label:'Account Type',   value: acc?.account_type || '—' },
                          { label:'Currency',       value: acc?.currency_code || '—' },
                          { label:'Balance',        value: bal !== null && acc ? fmt(bal, acc.currency_code) : 'No balance' },
                          { label:'Status',         value: acc?.status || 'unprovisioned' },
                          { label:'KYC Status',     value: acc?.kyc_status || 'pending' },
                          { label:'Registered',     value: fmtDate(customer.registeredAt) },
                          { label:'User ID',        value: customer.id.slice(0,16) + '…' },
                        ].map(({ label, value }) => (
                          <div key={label} className="bg-white rounded-xl p-3 border border-[#e4e9f0]">
                            <p className="text-[10px] text-[#52657A] uppercase tracking-wider">{label}</p>
                            <p className="text-sm font-semibold text-[#071D36] mt-0.5 break-all">{value}</p>
                          </div>
                        ))}
                      </div>
                      <div className="flex flex-wrap gap-3 mt-4">
                        <Link href="/admin/balance"
                          className="inline-flex items-center gap-2 bg-[#071D36] hover:bg-[#102B48] text-white font-semibold px-4 py-2 rounded-xl text-xs transition-colors">
                          <i className="fa-solid fa-scale-balanced text-[9px]" /> Adjust Balance
                        </Link>
                        <Link href="/admin/verification"
                          className="inline-flex items-center gap-2 border border-[#e4e9f0] hover:border-[#2687B4] text-[#52657A] hover:text-[#2687B4] font-semibold px-4 py-2 rounded-xl text-xs transition-colors">
                          <i className="fa-solid fa-user-check text-[9px]" /> Full Profile
                        </Link>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
