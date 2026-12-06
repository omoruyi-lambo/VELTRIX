'use client';

import { useEffect, useState } from 'react';
import PageHeader from '@/components/dashboard/PageHeader';
import SupportChat from '@/components/support/SupportChat';
import { getSupabaseBrowserClient } from '@/lib/supabase/browserClient';
import Link from 'next/link';

const FAQS = [
  { q: 'How do I open a new currency account?',    a: 'Contact our support team via chat below. Our onboarding team will guide you.' },
  { q: 'When will transfers and deposits be available?', a: 'We are configuring our banking provider integrations. You will be notified by email as soon as these features are live.' },
  { q: 'How do I update my email address?',        a: 'Email changes require identity verification. Please contact our support team to request this.' },
  { q: 'Is my data secure?',                       a: 'Yes. All data is encrypted in transit and at rest using 256-bit SSL encryption.' },
  { q: 'How do I report suspicious activity?',     a: 'Contact our security team immediately via the chat below or email security@veltrix.com.' },
];

export default function SupportPage() {
  const [user,    setUser]    = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) { setLoading(false); return; }
    supabase.auth.getSession().then(({ data }) => {
      setUser(data?.session?.user || null);
      setLoading(false);
    });
  }, []);

  return (
    <div className="max-w-5xl space-y-7">
      <PageHeader
        icon="fa-solid fa-headset"
        title="Help & Support"
        subtitle="Chat with our AI assistant or request a human agent."
        breadcrumb={[{ label: 'Support' }]}
      />

      <div className="grid grid-cols-1 xl:grid-cols-5 gap-6">

        {/* ── Live Chat (wider column) ── */}
        <div className="xl:col-span-3 h-[600px] flex flex-col">
          {loading ? (
            <div className="bg-white rounded-2xl border border-[#e4e9f0] flex items-center justify-center h-full">
              <i className="fa-solid fa-spinner fa-spin text-[#2687B4] text-2xl" />
            </div>
          ) : (
            <SupportChat user={user} />
          )}
        </div>

        {/* ── Right panel ── */}
        <div className="xl:col-span-2 space-y-5">

          {/* Contact channels */}
          <div className="bg-white rounded-2xl border border-[#e4e9f0] p-5">
            <h3 className="font-semibold text-[#071D36] text-sm mb-4 flex items-center gap-2">
              <i className="fa-solid fa-phone text-[#2687B4]" />
              Other Contact Options
            </h3>
            <div className="space-y-3">
              {[
                { icon: 'fa-solid fa-envelope', label: 'Email Support',  value: 'support@veltrix.com', href: 'mailto:support@veltrix.com', sub: 'Response within 24 hours' },
                { icon: 'fa-solid fa-phone',    label: 'Phone Support',  value: '+44 20 0000 0000',    href: 'tel:+442000000000',           sub: 'Mon–Fri 9am–6pm GMT' },
                { icon: 'fa-solid fa-shield-halved', label: 'Security Team', value: 'security@veltrix.com', href: 'mailto:security@veltrix.com', sub: 'For urgent security concerns' },
              ].map((c) => (
                <a key={c.label} href={c.href} className="flex items-start gap-3 p-3 rounded-xl bg-[#F0F3F8] hover:bg-[#DCECF7] transition-colors group">
                  <div className="w-8 h-8 rounded-lg bg-[#071D36] flex items-center justify-center flex-shrink-0">
                    <i className={`${c.icon} text-[#2687B4] text-xs`} />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-[#071D36]">{c.label}</p>
                    <p className="text-xs text-[#2687B4] font-medium">{c.value}</p>
                    <p className="text-[10px] text-[#52657A]">{c.sub}</p>
                  </div>
                </a>
              ))}
            </div>
          </div>

          {/* Emergency alert */}
          <div className="flex items-start gap-3 bg-red-50 border border-red-200 rounded-xl p-4">
            <i className="fa-solid fa-triangle-exclamation text-red-500 mt-0.5 flex-shrink-0" />
            <div className="text-xs text-red-700">
              <p className="font-semibold mb-1">Suspicious activity?</p>
              <p>Contact us immediately at <a href="mailto:security@veltrix.com" className="underline font-semibold">security@veltrix.com</a></p>
            </div>
          </div>

          {/* FAQs */}
          <div className="bg-white rounded-2xl border border-[#e4e9f0] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#f0f3f8]">
              <h3 className="font-semibold text-[#071D36] text-sm">Common Questions</h3>
            </div>
            <div className="divide-y divide-[#f0f3f8]">
              {FAQS.map((faq, i) => (
                <details key={i} className="group">
                  <summary className="flex items-center justify-between gap-3 px-5 py-3.5 text-xs font-semibold text-[#071D36] list-none cursor-pointer hover:bg-[#F8FAFC] transition-colors">
                    {faq.q}
                    <i className="fa-solid fa-chevron-down text-[#52657A] text-[9px] flex-shrink-0 group-open:rotate-180 transition-transform" />
                  </summary>
                  <div className="px-5 pb-3.5">
                    <p className="text-xs text-[#52657A] leading-relaxed">{faq.a}</p>
                  </div>
                </details>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
