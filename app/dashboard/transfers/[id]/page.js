'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getSupabaseBrowserClient } from '@/lib/supabase/browserClient';

const STEPS = ['initiated','pending','review_required','processing','compliance_review','sent_to_intermediary','received_by_destination','completed'];
const LABELS = {
  initiated:'Transfer initiated', pending:'Pending review', review_required:'Review required', processing:'Processing', compliance_review:'Compliance review',
  sent_to_intermediary:'Sent to intermediary bank',
  received_by_destination:'Received by destination bank', completed:'Successful',
};

export default function TransferTrackingPage({ params }) {
  const [id, setId] = useState(null);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => { params.then(p => setId(p.id)); }, [params]);
  useEffect(() => {
    if (!id) return;
    let active = true;
    let channel;
    (async () => {
      const supabase = getSupabaseBrowserClient();
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData?.session?.access_token;
      const response = await fetch(`/api/transfers/${id}`, { headers: { Authorization: `Bearer ${token}` } });
      const result = await response.json();
      if (!active) return;
      if (!response.ok) setError(result.error || 'Unable to load transfer');
      else {
        setData(result);
        channel = supabase.channel(`transfer-status-${id}`)
          .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'sim_transfers', filter: `id=eq.${id}` }, payload => {
            setData(previous => previous ? { ...previous, transfer: { ...previous.transfer, ...payload.new } } : previous);
          }).subscribe();
      }
    })();
    const refresh = setInterval(async () => {
      const supabase = getSupabaseBrowserClient();
      const { data: sessionData } = await supabase.auth.getSession();
      const response = await fetch(`/api/transfers/${id}`, { headers: { Authorization: `Bearer ${sessionData?.session?.access_token || ''}` } });
      const result = await response.json();
      if (active && response.ok) setData(result);
    }, 15000);
    return () => { active = false; clearInterval(refresh); if (channel) supabase.removeChannel(channel); };
  }, [id]);

  if (error) return <div className="max-w-3xl rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">{error}</div>;
  if (!data) return <div className="animate-pulse h-64 rounded-2xl bg-white border border-[#e4e9f0]" />;

  const transfer = data.transfer;
  const currentIndex = STEPS.indexOf(transfer.status);
  const isTerminal = ['failed','rejected','cancelled','returned','reversed'].includes(transfer.status);

  return (
    <div className="max-w-3xl space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#2687B4] uppercase tracking-wider">Transfer tracking</p>
          <h1 className="mt-1 text-2xl font-bold text-[#071D36]">{transfer.reference}</h1>
        </div>
        <span className="rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-bold text-blue-800">ACCOUNT RECORD</span>
      </div>

      <div className="rounded-2xl border border-[#e4e9f0] bg-white p-6">
        <div className="grid gap-3 sm:grid-cols-2 text-sm">
          <div><p className="text-xs text-[#52657A]">Recipient</p><p className="font-semibold text-[#071D36]">{transfer.recipient_name}</p></div>
          <div><p className="text-xs text-[#52657A]">Receiving bank</p><p className="font-semibold text-[#071D36]">{transfer.recipient_bank_name || 'Verification required'}</p></div>
          <div><p className="text-xs text-[#52657A]">Amount</p><p className="font-semibold text-[#071D36]">{transfer.debit_amount_minor / 100} {transfer.sender_currency}</p></div>
          <div><p className="text-xs text-[#52657A]">Current status</p><p className="font-semibold capitalize text-[#071D36]">{LABELS[transfer.status] || transfer.status.replaceAll('_',' ')}</p></div>
        </div>
      </div>

      {['pending', 'review_required'].includes(transfer.status) && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
          <p className="font-bold">This transfer is pending review</p>
          <p className="mt-1">{transfer.pending_reason || 'Your transfer is undergoing additional processing and verification.'}</p>
          {transfer.pending_review_at && <p className="mt-2 text-xs font-semibold">Expected review date: {new Date(transfer.pending_review_at).toLocaleDateString('en-GB')}</p>}
        </div>
      )}

      <div className="rounded-2xl border border-[#e4e9f0] bg-white p-6">
        {isTerminal ? (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <strong>{transfer.status.toUpperCase()}</strong> — {transfer.rejection_reason || 'No additional status reason recorded.'}
          </div>
        ) : (
          <div className="space-y-0">
            {STEPS.map((step, index) => {
              const complete = index <= currentIndex;
              return (
                <div key={step} className="flex gap-4">
                  <div className="flex flex-col items-center">
                    <div className={`flex h-8 w-8 items-center justify-center rounded-full ${complete ? 'bg-[#2687B4] text-white' : 'bg-[#F0F3F8] text-[#8290A0]'}`}>
                      <i className={`fa-solid ${complete ? 'fa-check' : 'fa-circle'} text-xs`} />
                    </div>
                    {index < STEPS.length - 1 && <div className={`h-10 w-px ${complete && index < currentIndex ? 'bg-[#2687B4]' : 'bg-[#e4e9f0]'}`} />}
                  </div>
                  <div className="pb-5"><p className={`text-sm font-semibold ${complete ? 'text-[#071D36]' : 'text-[#52657A]'}`}>{LABELS[step]}</p></div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="flex gap-3">
        <a href={`/api/receipts/${transfer.id}`} target="_blank" rel="noreferrer" className="flex-1 rounded-xl border border-[#dce3ec] px-4 py-3 text-center text-sm font-semibold text-[#071D36]">View Receipt</a>
        <Link href="/dashboard/transactions" className="flex-1 rounded-xl bg-[#071D36] px-4 py-3 text-center text-sm font-semibold text-white">Transaction History</Link>
      </div>
    </div>
  );
}
