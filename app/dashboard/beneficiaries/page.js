'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import PageHeader from '@/components/dashboard/PageHeader';
import { getSupabaseBrowserClient } from '@/lib/supabase/browserClient';

const CURRENCIES = ['GBP','USD','EUR','CAD','CHF','NGN','AUD','SGD','JPY','INR','BRL'];
const inputClass = 'w-full rounded-xl border border-[#DCE3EC] bg-white px-3.5 py-3 text-sm text-[#172536] outline-none focus:border-[#3B82A0]';

function masked(value) {
  if (!value) return 'Bank details not provided';
  const clean = String(value).replace(/\s/g, '');
  return `•••• ${clean.slice(-4)}`;
}

export default function BeneficiariesPage() {
  const [beneficiaries, setBeneficiaries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [removingId, setRemovingId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [form, setForm] = useState({ nickname: '', recipientName: '', bankName: '', accountNumber: '', iban: '', bic: '', currencyCode: 'GBP', countryCode: '' });

  const token = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return '';
    const { data } = await supabase.auth.getSession();
    return data?.session?.access_token || '';
  }, []);

  const load = useCallback(async () => {
    try {
      const accessToken = await token();
      const response = await fetch('/api/transfers/beneficiaries', { headers: { Authorization: `Bearer ${accessToken}` } });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Unable to load beneficiaries.');
      setBeneficiaries(data.beneficiaries || []);
    } catch (loadError) { setError(loadError.message); }
    finally { setLoading(false); }
  }, [token]);

  // Initial data load is asynchronous; updates occur only after the API response.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { load(); }, [load]);

  const updateForm = key => event => setForm(current => ({ ...current, [key]: event.target.value }));

  const addBeneficiary = async event => {
    event.preventDefault();
    setSaving(true); setError(''); setNotice('');
    try {
      const accessToken = await token();
      const response = await fetch('/api/transfers/beneficiaries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({ ...form, recipientType: 'external' }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Unable to save beneficiary.');
      setBeneficiaries(current => [data.beneficiary, ...current]);
      setForm({ nickname: '', recipientName: '', bankName: '', accountNumber: '', iban: '', bic: '', currencyCode: 'GBP', countryCode: '' });
      setNotice('Beneficiary saved.');
    } catch (saveError) { setError(saveError.message); }
    finally { setSaving(false); }
  };

  const removeBeneficiary = async beneficiary => {
    if (!window.confirm(`Remove ${beneficiary.nickname} from your saved beneficiaries?`)) return;
    setRemovingId(beneficiary.id); setError(''); setNotice('');
    try {
      const accessToken = await token();
      const response = await fetch('/api/transfers/beneficiaries', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({ beneficiaryId: beneficiary.id }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Unable to remove beneficiary.');
      setBeneficiaries(current => current.filter(item => item.id !== beneficiary.id));
      setNotice('Beneficiary removed.');
    } catch (removeError) { setError(removeError.message); }
    finally { setRemovingId(''); }
  };

  return (
    <div className="max-w-6xl space-y-6">
      <PageHeader icon="fa-solid fa-address-book" title="Beneficiaries" subtitle="Manage saved recipients for your transfers." breadcrumb={[{ label: 'Beneficiaries' }]} />
      {notice && <p role="status" className="rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">{notice}</p>}
      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <section className="overflow-hidden rounded-2xl border border-[#E4E9F0] bg-white">
          <div className="flex items-center justify-between border-b border-[#EDF0F5] px-5 py-4">
            <div><h2 className="text-sm font-bold text-[#14283D]">Saved recipients</h2><p className="mt-1 text-xs text-[#52657A]">{beneficiaries.length} active</p></div>
            <Link href="/dashboard/transfers" className="text-xs font-semibold text-[#3B82A0]">Make a transfer</Link>
          </div>
          {loading ? <div className="p-8 text-center text-sm text-[#52657A]">Loading saved recipients…</div> : beneficiaries.length === 0 ? (
            <div className="p-10 text-center"><i className="fa-solid fa-address-book text-3xl text-[#A0AAB4]" /><p className="mt-3 text-sm font-semibold text-[#172536]">No beneficiaries saved</p><p className="mt-1 text-xs text-[#52657A]">Add a recipient to make future transfers easier.</p></div>
          ) : (
            <ul className="divide-y divide-[#EDF0F5]">
              {beneficiaries.map(beneficiary => (
                <li key={beneficiary.id} className="flex items-center gap-4 px-5 py-4">
                  <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-[#F5F7FA] text-[#3B82A0]"><i className="fa-solid fa-user" /></div>
                  <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-[#172536]">{beneficiary.nickname}</p><p className="truncate text-xs text-[#52657A]">{beneficiary.recipient_name} · {beneficiary.bank_name || beneficiary.currency_code}</p><p className="mt-1 font-mono text-xs text-[#52657A]">{masked(beneficiary.iban || beneficiary.account_number)}</p></div>
                  <button type="button" title="Remove beneficiary" aria-label={`Remove ${beneficiary.nickname}`} onClick={() => removeBeneficiary(beneficiary)} disabled={removingId === beneficiary.id} className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg text-[#52657A] hover:bg-red-50 hover:text-red-700 disabled:opacity-50"><i className={`fa-solid ${removingId === beneficiary.id ? 'fa-spinner fa-spin' : 'fa-trash'} text-xs`} /></button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <form onSubmit={addBeneficiary} className="space-y-4 rounded-2xl border border-[#E4E9F0] bg-white p-5">
          <div><h2 className="text-sm font-bold text-[#14283D]">Add beneficiary</h2><p className="mt-1 text-xs text-[#52657A]">Bank details are stored privately with your account.</p></div>
          <input required maxLength={60} value={form.nickname} onChange={updateForm('nickname')} placeholder="Nickname" className={inputClass} />
          <input required maxLength={120} value={form.recipientName} onChange={updateForm('recipientName')} placeholder="Recipient legal name" className={inputClass} />
          <input maxLength={120} value={form.bankName} onChange={updateForm('bankName')} placeholder="Bank name (optional)" className={inputClass} />
          <input maxLength={50} value={form.accountNumber} onChange={updateForm('accountNumber')} placeholder="Account number (optional)" className={inputClass} />
          <input maxLength={50} value={form.iban} onChange={updateForm('iban')} placeholder="IBAN (optional)" className={inputClass} />
          <div className="grid grid-cols-2 gap-3"><input maxLength={11} value={form.bic} onChange={updateForm('bic')} placeholder="SWIFT/BIC" className={inputClass} /><select value={form.currencyCode} onChange={updateForm('currencyCode')} className={inputClass}>{CURRENCIES.map(currency => <option key={currency}>{currency}</option>)}</select></div>
          <input maxLength={2} value={form.countryCode} onChange={updateForm('countryCode')} placeholder="Country code (e.g. GB)" className={inputClass} />
          <button type="submit" disabled={saving} className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#14283D] px-4 py-3 text-sm font-semibold text-white disabled:opacity-60">{saving ? <><i className="fa-solid fa-spinner fa-spin" />Saving…</> : <><i className="fa-solid fa-plus" />Save beneficiary</>}</button>
        </form>
      </div>
    </div>
  );
}
