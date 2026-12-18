'use client';

import { useCallback, useEffect, useState } from 'react';
import { getSupabaseBrowserClient } from '@/lib/supabase/browserClient';

const ROLES = ['customer','operations','compliance','approver','admin','super_admin'];

export default function AdminManagementPage() {
  const [query, setQuery] = useState('');
  const [users, setUsers] = useState([]);
  const [audit, setAudit] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [selected, setSelected] = useState(null);
  const [newRole, setNewRole] = useState('admin');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const getToken = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return null;
    const { data } = await supabase.auth.getSession();
    return data?.session?.access_token || null;
  }, []);

  const load = useCallback(async (search = '') => {
    setLoading(true); setError('');
    const token = await getToken();
    const response = await fetch(`/api/admin/management?q=${encodeURIComponent(search)}`, { headers: { Authorization: `Bearer ${token}` } });
    const data = await response.json();
    if (!response.ok) setError(data.error || 'Unable to load administrator management.');
    else { setUsers(data.users || []); setAudit(data.audit || []); }
    setLoading(false);
  }, [getToken]);

  // Load registered users and audit records after the authenticated request completes.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { load(); }, [load]);

  const changeRole = async () => {
    if (!selected || !reason.trim()) { setError('A confirmation reason is required.'); return; }
    const confirmed = window.confirm(`Confirm changing ${selected.email}'s role to ${newRole}? This is recorded in the administrator audit history.`);
    if (!confirmed) return;
    setSubmitting(true); setError('');
    try {
      const token = await getToken();
      const response = await fetch('/api/admin/management', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ userId: selected.id, role: newRole, reason: reason.trim() }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Role change failed');
      setSelected(null); setReason(''); setNotice(`Role updated for ${selected.email}.`); await load(query);
    } catch (changeError) { setError(changeError.message); }
    finally { setSubmitting(false); }
  };

  return (
    <div className="max-w-6xl space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#3B82A0]">Super administrator</p>
        <h1 className="mt-1 text-2xl font-bold text-[#14283D]">Admin Management</h1>
        <p className="mt-1 text-sm text-[#52657A]">Manage privileged roles and review role-change audit history.</p>
      </div>

      {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
      {notice && <div role="status" className="rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">{notice}</div>}

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <section className="rounded-2xl border border-[#E4E9F0] bg-white overflow-hidden">
          <div className="border-b border-[#EDF0F5] p-4">
            <div className="relative"><i className="fa-solid fa-magnifying-glass absolute left-3.5 top-1/2 -translate-y-1/2 text-xs text-[#A0AAB4]" /><input value={query} onChange={event => { setQuery(event.target.value); load(event.target.value); }} placeholder="Search registered users by email" className="w-full rounded-xl border border-[#DCE3EC] py-3 pl-10 pr-4 text-sm outline-none focus:border-[#3B82A0]" /></div>
          </div>
          {loading ? <div className="p-8 text-center text-sm text-[#52657A]">Loading registered users…</div> : users.length === 0 ? <div className="p-12 text-center text-sm text-[#52657A]">No registered users found.</div> : (
            <div className="divide-y divide-[#EDF0F5]">
              {users.map(user => (
                <button key={user.id} onClick={() => { setSelected(user); setNewRole(user.role === 'customer' ? 'admin' : user.role); setReason(''); }} className="flex w-full items-center gap-4 px-5 py-4 text-left hover:bg-[#F8FAFC]">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#14283D] text-sm font-bold text-white">{(user.name || user.email || 'U')[0].toUpperCase()}</div>
                  <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-[#14283D]">{user.name}</p><p className="truncate text-xs text-[#52657A]">{user.email}</p></div>
                  <span className="rounded-full border border-[#DCE3EC] bg-[#F5F7FA] px-2.5 py-1 text-xs font-semibold text-[#263B50]">{user.role}</span>
                  <i className="fa-solid fa-chevron-right text-xs text-[#A0AAB4]" />
                </button>
              ))}
            </div>
          )}
        </section>

        <aside className="space-y-6">
          <section className="rounded-2xl border border-[#E4E9F0] bg-white p-5">
            <h2 className="text-sm font-bold text-[#14283D]">Role change</h2>
            {!selected ? <p className="mt-3 text-sm text-[#52657A]">Select a registered user to change their role.</p> : (
              <div className="mt-4 space-y-4">
                <div><p className="text-sm font-semibold text-[#14283D]">{selected.name}</p><p className="text-xs text-[#52657A]">{selected.email}</p></div>
                <div><label className="mb-1.5 block text-xs font-semibold text-[#52657A]">New role</label><select value={newRole} onChange={event => setNewRole(event.target.value)} className="w-full rounded-xl border border-[#DCE3EC] px-3 py-3 text-sm">{ROLES.map(role => <option key={role} value={role}>{role}</option>)}</select></div>
                <div><label className="mb-1.5 block text-xs font-semibold text-[#52657A]">Confirmation reason</label><textarea value={reason} onChange={event => setReason(event.target.value)} rows={3} className="w-full resize-none rounded-xl border border-[#DCE3EC] px-3 py-3 text-sm" placeholder="Required audit reason" /></div>
                <button disabled={submitting || !reason.trim()} onClick={changeRole} className="w-full rounded-xl bg-[#14283D] px-4 py-3 text-sm font-bold text-white disabled:opacity-50">{submitting ? 'Applying…' : 'Confirm role change'}</button>
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-[#E4E9F0] bg-white overflow-hidden">
            <div className="border-b border-[#EDF0F5] px-5 py-4"><h2 className="text-sm font-bold text-[#14283D]">Recent audit history</h2></div>
            {audit.length === 0 ? <p className="p-5 text-sm text-[#52657A]">No role changes recorded.</p> : <div className="max-h-72 divide-y divide-[#EDF0F5] overflow-y-auto">{audit.map(row => <div key={row.id} className="px-5 py-3"><p className="text-xs font-semibold text-[#14283D]">{row.action} · {row.previous_role || 'customer'} → {row.new_role}</p><p className="mt-1 text-[11px] text-[#52657A]">{row.reason || 'No reason recorded'} · {new Date(row.created_at).toLocaleString()}</p></div>)}</div>}
          </section>
        </aside>
      </div>
    </div>
  );
}
