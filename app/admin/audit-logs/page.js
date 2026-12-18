'use client';

import { useCallback, useEffect, useState } from 'react';
import { getSupabaseBrowserClient } from '@/lib/supabase/browserClient';

export default function AdminAuditLogsPage() {
  const [events, setEvents] = useState([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    const { data } = await supabase.auth.getSession();
    const response = await fetch('/api/admin/audit-logs?limit=500', { headers: { Authorization: `Bearer ${data?.session?.access_token || ''}` } });
    const result = await response.json();
    if (!response.ok) setError(result.error || 'Unable to load audit history.');
    else setEvents(result.events || []);
    setLoading(false);
  }, []);

  // Initial data load is asynchronous; updates occur only after the API response.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { load(); }, [load]);
  const filtered = events.filter(event => `${event.event} ${event.description} ${event.actor} ${event.subject}`.toLowerCase().includes(query.toLowerCase()));

  return (
    <div className="max-w-7xl space-y-5">
      <header><p className="text-xs font-semibold uppercase tracking-widest text-[#3B82A0]">Compliance and operations</p><h1 className="mt-1 text-2xl font-bold text-[#14283D]">Audit Logs</h1><p className="mt-1 text-sm text-[#52657A]">Immutable activity from audit, role-change and balance-adjustment records.</p></header>
      {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}
      <section className="overflow-hidden rounded-2xl border border-[#E4E9F0] bg-white">
        <div className="border-b border-[#EDF0F5] p-4"><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Filter by event, description or ID" className="w-full rounded-xl border border-[#DCE3EC] px-4 py-3 text-sm outline-none focus:border-[#3B82A0]" /></div>
        {loading ? <p className="p-8 text-center text-sm text-[#52657A]">Loading audit history…</p> : filtered.length === 0 ? <p className="p-10 text-center text-sm text-[#52657A]">No matching audit records.</p> : (
          <div className="divide-y divide-[#EDF0F5]">
            {filtered.map(event => <article key={event.id} className="grid gap-2 px-5 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><span className="rounded-full bg-[#F5F7FA] px-2.5 py-1 text-[11px] font-semibold text-[#263B50]">{event.kind.replaceAll('_',' ')}</span><span className="text-xs font-bold text-[#14283D]">{event.event}</span></div><p className="mt-2 break-words text-sm text-[#263B50]">{event.description}</p><p className="mt-1 break-all text-[11px] text-[#52657A]">Actor: {event.actor || 'system'} · Subject: {event.subject || '—'}</p></div><time className="whitespace-nowrap text-xs text-[#52657A]">{event.createdAt ? new Date(event.createdAt).toLocaleString() : '—'}</time></article>)}
          </div>
        )}
      </section>
    </div>
  );
}
