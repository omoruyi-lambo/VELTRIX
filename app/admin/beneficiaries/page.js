'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { getSupabaseBrowserClient } from '@/lib/supabase/browserClient';

function mask(value) {
  if (!value) return '—';
  const compact = String(value).replace(/\s/g, '');
  return `•••• ${compact.slice(-4)}`;
}

function statusLabel(row) {
  if (!row || !row.is_active) return 'Inactive';
  return row.verification_status === 'verified' ? 'Verified' : 'Awaiting verification';
}

function statusClasses(row) {
  if (!row || !row.is_active) return 'border-[#DCE3EC] bg-[#F5F7FA] text-[#52657A]';
  if (row.verification_status === 'verified') return 'border-emerald-200 bg-emerald-50 text-emerald-700';
  return 'border-amber-200 bg-amber-50 text-amber-700';
}

const EMPTY_FORM = {
  id: '',
  beneficiary_name: '',
  bank_name: '',
  iban: '',
  bic_swift: '',
  bank_address: '',
  city: '',
  postal_code: '',
  country: '',
  country_code: '',
  currency: 'EUR',
  verification_status: 'awaiting_verification',
  verification_source: '',
  is_active: true,
};

function RecordForm({ initial, busy, onCancel, onSave }) {
  const [form, setForm] = useState(initial);
  const set = (key, value) => setForm(current => ({ ...current, [key]: value }));
  const field = 'w-full rounded-xl border border-[#DCE3EC] bg-white px-3.5 py-2.5 text-sm text-[#14283D] outline-none focus:border-[#3B82A0]';
  const label = 'mb-1 block text-xs font-semibold uppercase tracking-wide text-[#52657A]';
  const isEdit = Boolean(form.id);

  return (
    <section className="rounded-2xl border border-[#DCE3EC] bg-white p-5">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-bold text-[#14283D]">{isEdit ? 'Edit saved beneficiary' : 'Add saved beneficiary'}</h2>
        <button type="button" onClick={onCancel} className="text-sm font-semibold text-[#52657A] hover:text-[#14283D]">Close</button>
      </div>
      <form onSubmit={event => { event.preventDefault(); onSave(form); }} className="grid gap-4 sm:grid-cols-2">
        <div><label className={label}>Beneficiary name</label><input required value={form.beneficiary_name} onChange={event => set('beneficiary_name', event.target.value)} className={field} /></div>
        <div><label className={label}>Bank name</label><input required value={form.bank_name} onChange={event => set('bank_name', event.target.value)} className={field} /></div>
        <div className="sm:col-span-2"><label className={label}>IBAN</label><input required value={form.iban} onChange={event => set('iban', event.target.value)} placeholder="e.g. BE75 9055 8265 4351" className={`${field} font-mono uppercase`} /></div>
        <div><label className={label}>BIC / SWIFT</label><input required value={form.bic_swift} onChange={event => set('bic_swift', event.target.value)} placeholder="e.g. TRWIBEB1XXX" className={`${field} font-mono uppercase`} /></div>
        <div><label className={label}>Bank address</label><input value={form.bank_address || ''} onChange={event => set('bank_address', event.target.value)} className={field} /></div>
        <div><label className={label}>City</label><input value={form.city || ''} onChange={event => set('city', event.target.value)} className={field} /></div>
        <div><label className={label}>Postal code</label><input value={form.postal_code || ''} onChange={event => set('postal_code', event.target.value)} className={field} /></div>
        <div><label className={label}>Country</label><input required value={form.country} onChange={event => set('country', event.target.value)} placeholder="e.g. Belgium" className={field} /></div>
        <div><label className={label}>Country code</label><input required maxLength={2} value={form.country_code} onChange={event => set('country_code', event.target.value.toUpperCase())} placeholder="e.g. BE" className={`${field} uppercase`} /></div>
        <div><label className={label}>Currency</label><input required maxLength={3} value={form.currency} onChange={event => set('currency', event.target.value.toUpperCase())} placeholder="e.g. EUR" className={`${field} uppercase`} /></div>
        <div>
          <label className={label}>Verification status</label>
          <select value={form.verification_status} onChange={event => set('verification_status', event.target.value)} className={field}>
            <option value="awaiting_verification">Awaiting verification</option>
            <option value="verified">Verified</option>
          </select>
        </div>
        <div><label className={label}>Verification source (optional)</label><input value={form.verification_source || ''} onChange={event => set('verification_source', event.target.value)} placeholder="e.g. administrator_confirmation" className={field} /></div>
        <div className="flex items-end pb-2">
          <label className="flex items-center gap-2 text-sm text-[#263B50]">
            <input type="checkbox" checked={form.is_active} onChange={event => set('is_active', event.target.checked)} className="h-4 w-4 rounded border-[#DCE3EC]" />
            Active in customer lookup
          </label>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-3 sm:col-span-2">
          <button type="button" onClick={onCancel} className="rounded-xl border border-[#DCE3EC] bg-white px-4 py-2.5 text-sm font-semibold text-[#263B50] hover:bg-[#F5F7FA]">Cancel</button>
          <button type="submit" disabled={busy} className="rounded-xl bg-[#14283D] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#263B50] disabled:opacity-60">{busy ? 'Saving…' : isEdit ? 'Save changes' : 'Add beneficiary'}</button>
        </div>
      </form>
    </section>
  );
}

export default function AdminBeneficiariesPage() {
  const [scope, setScope] = useState('directory');
  const [rows, setRows] = useState([]);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (activeScope = 'directory', q = '') => {
    setError('');
    try {
      const supabase = getSupabaseBrowserClient();
      const { data } = await supabase.auth.getSession();
      const response = await fetch(`/api/admin/beneficiaries?scope=${activeScope}&q=${encodeURIComponent(q)}`, {
        headers: { Authorization: `Bearer ${data?.session?.access_token || ''}` },
      });
      const result = await response.json();
      if (!response.ok) {
        setError(result.error || 'Unable to load saved beneficiaries.');
        setRows([]);
      } else {
        setRows(result.beneficiaries || []);
      }
    } catch (loadError) {
      setError(loadError.message || 'Unable to load saved beneficiaries.');
    } finally {
      setLoading(false);
    }
  }, []);

  // Initial load and debounced search.
  useEffect(() => {
    const timer = setTimeout(() => { load(scope, query); }, query ? 350 : 0);
    return () => clearTimeout(timer);
  }, [scope, query, load]);

  const mutate = async (method, body, successMessage) => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const supabase = getSupabaseBrowserClient();
      const { data } = await supabase.auth.getSession();
      const response = await fetch('/api/admin/beneficiaries', {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${data?.session?.access_token || ''}`,
        },
        body: JSON.stringify(body),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Request failed.');
      setNotice(successMessage);
      await load(scope, query);
      return true;
    } catch (mutateError) {
      setError(mutateError.message);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const saveForm = async values => {
    const ok = values.id
      ? await mutate('PATCH', values, 'Beneficiary updated.')
      : await mutate('POST', values, 'Beneficiary added.');
    if (ok) setForm(null);
  };

  const visibleRows = useMemo(() => {
    if (scope !== 'directory' || statusFilter === 'all') return rows;
    return rows.filter(row => statusLabel(row) === statusFilter);
  }, [rows, scope, statusFilter]);

  return (
    <div className="max-w-7xl space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[#3B82A0]">Banking operations</p>
          <h1 className="mt-1 text-2xl font-bold text-[#14283D]">Saved Beneficiaries</h1>
          <p className="mt-1 text-sm text-[#52657A]">Admin-managed beneficiary directory used for automatic IBAN lookup. Only active and verified records appear in the customer transfer form.</p>
        </div>
        {scope === 'directory' && (
          <button type="button" onClick={() => { setForm({ ...EMPTY_FORM }); setNotice(''); setError(''); }} className="rounded-xl bg-[#14283D] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#263B50]">
            Add beneficiary
          </button>
        )}
      </header>

      {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}
      {notice && <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">{notice}</div>}

      {form && (
        <RecordForm
          key={form.id || 'new'}
          initial={form}
          busy={busy}
          onCancel={() => setForm(null)}
          onSave={saveForm}
        />
      )}

      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => { setScope('directory'); setLoading(true); }} className={`rounded-xl px-4 py-2 text-sm font-semibold ${scope === 'directory' ? 'bg-[#14283D] text-white' : 'border border-[#DCE3EC] bg-white text-[#263B50] hover:bg-[#F5F7FA]'}`}>Saved Beneficiaries</button>
        <button type="button" onClick={() => { setScope('customer'); setLoading(true); }} className={`rounded-xl px-4 py-2 text-sm font-semibold ${scope === 'customer' ? 'bg-[#14283D] text-white' : 'border border-[#DCE3EC] bg-white text-[#263B50] hover:bg-[#F5F7FA]'}`}>Customer-saved recipients</button>
      </div>

      <section className="overflow-hidden rounded-2xl border border-[#E4E9F0] bg-white">
        <div className="flex flex-wrap gap-3 border-b border-[#EDF0F5] p-4">
          <input
            value={query}
            onChange={event => setQuery(event.target.value)}
            placeholder={scope === 'directory' ? 'Search by name, IBAN or bank' : 'Search recipient, bank or customer email'}
            className="min-w-[240px] flex-1 rounded-xl border border-[#DCE3EC] px-4 py-2.5 text-sm outline-none focus:border-[#3B82A0]"
          />
          {scope === 'directory' && (
            <select value={statusFilter} onChange={event => setStatusFilter(event.target.value)} className="rounded-xl border border-[#DCE3EC] bg-white px-3.5 py-2.5 text-sm text-[#263B50] outline-none focus:border-[#3B82A0]">
              <option value="all">All statuses</option>
              <option value="Verified">Verified</option>
              <option value="Awaiting verification">Awaiting verification</option>
              <option value="Inactive">Inactive</option>
            </select>
          )}
        </div>

        {loading ? (
          <p className="p-8 text-center text-sm text-[#52657A]">Loading saved beneficiaries…</p>
        ) : visibleRows.length === 0 ? (
          <p className="p-10 text-center text-sm text-[#52657A]">{scope === 'directory' ? 'No saved beneficiaries found.' : 'No customer-saved recipients found.'}</p>
        ) : scope === 'directory' ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-left">
              <thead className="bg-[#F5F7FA] text-[11px] uppercase text-[#52657A]">
                <tr>
                  <th className="px-5 py-3">Beneficiary</th>
                  <th className="px-5 py-3">Bank</th>
                  <th className="px-5 py-3">IBAN</th>
                  <th className="px-5 py-3">Location</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF0F5]">
                {visibleRows.map(item => (
                  <tr key={item.id} className="align-top text-sm">
                    <td className="px-5 py-4">
                      <p className="font-semibold text-[#14283D]">{item.beneficiary_name}</p>
                      <p className="text-xs text-[#52657A]">{item.bic_swift || '—'}</p>
                    </td>
                    <td className="px-5 py-4 text-[#263B50]">
                      <p>{item.bank_name}</p>
                      <p className="text-xs text-[#52657A]">{item.bank_address || '—'}</p>
                    </td>
                    <td className="px-5 py-4 font-mono text-xs text-[#263B50]" title={item.iban_normalized}>{mask(item.iban_normalized)}</td>
                    <td className="px-5 py-4 text-[#263B50]">
                      <p>{[item.city, item.postal_code].filter(Boolean).join(' ') || '—'}</p>
                      <p className="text-xs text-[#52657A]">{item.country} ({item.country_code}) · {item.currency}</p>
                    </td>
                    <td className="px-5 py-4">
                      <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ${statusClasses(item)}`}>{statusLabel(item)}</span>
                      {item.verified_at && item.verification_status === 'verified' && (
                        <p className="mt-1 text-[11px] text-[#52657A]">{new Date(item.verified_at).toLocaleDateString()}</p>
                      )}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex flex-wrap justify-end gap-2">
                        <button type="button" disabled={busy} onClick={() => { setNotice(''); setError(''); setForm({
                          id: item.id,
                          beneficiary_name: item.beneficiary_name || '',
                          bank_name: item.bank_name || '',
                          iban: item.iban_normalized || item.iban || '',
                          bic_swift: item.bic_swift || '',
                          bank_address: item.bank_address || '',
                          city: item.city || '',
                          postal_code: item.postal_code || '',
                          country: item.country || '',
                          country_code: item.country_code || '',
                          currency: item.currency || '',
                          verification_status: item.verification_status || 'awaiting_verification',
                          verification_source: item.verification_source || '',
                          is_active: Boolean(item.is_active),
                        }); }} className="rounded-lg border border-[#DCE3EC] bg-white px-3 py-1.5 text-xs font-semibold text-[#263B50] hover:bg-[#F5F7FA]">Edit</button>
                        {item.verification_status !== 'verified' ? (
                          <button type="button" disabled={busy} onClick={() => mutate('PATCH', { id: item.id, verification_status: 'verified' }, 'Beneficiary marked as verified.')} className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100">Mark verified</button>
                        ) : (
                          <button type="button" disabled={busy} onClick={() => mutate('PATCH', { id: item.id, verification_status: 'awaiting_verification' }, 'Beneficiary set to awaiting verification.')} className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-700 hover:bg-amber-100">Set awaiting</button>
                        )}
                        <button type="button" disabled={busy} onClick={() => mutate('PATCH', { id: item.id, is_active: !item.is_active }, item.is_active ? 'Beneficiary deactivated.' : 'Beneficiary activated.')} className="rounded-lg border border-[#DCE3EC] bg-white px-3 py-1.5 text-xs font-semibold text-[#263B50] hover:bg-[#F5F7FA]">{item.is_active ? 'Deactivate' : 'Activate'}</button>
                        <button type="button" disabled={busy} onClick={() => { if (window.confirm('Delete this saved beneficiary? Existing transfers keep their saved snapshot.')) mutate('DELETE', { id: item.id }, 'Beneficiary deleted.'); }} className="rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50">Delete</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left">
              <thead className="bg-[#F5F7FA] text-[11px] uppercase text-[#52657A]">
                <tr>
                  <th className="px-5 py-3">Customer</th>
                  <th className="px-5 py-3">Recipient</th>
                  <th className="px-5 py-3">Bank</th>
                  <th className="px-5 py-3">Account reference</th>
                  <th className="px-5 py-3">Destination</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF0F5]">
                {visibleRows.map(item => (
                  <tr key={item.id} className="text-sm">
                    <td className="px-5 py-4 text-[#263B50]">{item.customerEmail || item.user_id}</td>
                    <td className="px-5 py-4"><p className="font-semibold text-[#14283D]">{item.nickname}</p><p className="text-xs text-[#52657A]">{item.recipient_name}</p></td>
                    <td className="px-5 py-4 text-[#263B50]">{item.bank_name || '—'}</td>
                    <td className="px-5 py-4 font-mono text-xs text-[#52657A]">{mask(item.iban || item.account_number)}</td>
                    <td className="px-5 py-4 text-[#263B50]">{item.country_code || '—'} · {item.currency_code}</td>
                    <td className="px-5 py-4"><span className="rounded-full border border-[#DCE3EC] bg-[#F5F7FA] px-2.5 py-1 text-xs capitalize text-[#263B50]">{item.is_active ? 'Active' : 'Removed'}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
