'use client';

import { useState } from 'react';
import PublicLayout from '@/components/PublicLayout';

const TOPICS = [
  'General Enquiry',
  'Account Opening',
  'Technical Support',
  'Security Concern',
  'Business Banking',
  'Investments',
  'Other',
];

const CONTACT_CHANNELS = [
  { icon: 'fa-solid fa-envelope',  title: 'Email Support',   detail: 'support@veltrix.com',    sub: 'Response within 24 hours',  href: 'mailto:support@veltrix.com', cta: 'Send Email' },
  { icon: 'fa-solid fa-phone',     title: 'Phone Support',   detail: '+44 20 0000 0000',        sub: 'Mon–Fri, 9am–6pm GMT',      href: 'tel:+442000000000',         cta: 'Call Now' },
  { icon: 'fa-solid fa-comments',  title: 'Live Chat',       detail: 'Chat with our team',      sub: 'Coming soon',               href: null,                        cta: 'Coming Soon' },
];

export default function ContactPage() {
  const [form, setForm] = useState({ name: '', email: '', topic: '', message: '' });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const set = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
    if (errors[key]) setErrors((er) => ({ ...er, [key]: undefined }));
  };

  const validate = () => {
    const e = {};
    if (!form.name.trim()) e.name = 'Please enter your name.';
    if (!form.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) e.email = 'Please enter a valid email address.';
    if (!form.topic) e.topic = 'Please select a topic.';
    if (!form.message.trim() || form.message.trim().length < 10) e.message = 'Please enter a message (at least 10 characters).';
    return e;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) { setErrors(validationErrors); return; }
    setLoading(true);
    // Simulate submission — replace with real backend/email service
    await new Promise((r) => setTimeout(r, 1200));
    setLoading(false);
    setSubmitted(true);
  };

  const inputClass = (key) =>
    `w-full rounded-xl border text-sm text-[#071D36] placeholder-[#a0aab4] px-4 py-3 outline-none transition-all bg-white ${
      errors[key] ? 'border-red-400 focus:border-red-500 focus:ring-2 focus:ring-red-100' : 'border-[#dce3ec] focus:border-[#2687B4] focus:ring-2 focus:ring-[#DCECF7]'
    }`;

  return (
    <PublicLayout>
      {/* Hero */}
      <section className="bg-[#071D36] pt-20 pb-24 relative overflow-hidden">
        <div className="absolute inset-0 opacity-[0.03]"
          style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, white 1px, transparent 0)', backgroundSize: '28px 28px' }}
          aria-hidden="true" />
        <div className="relative max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <div className="inline-flex items-center gap-2 bg-white/10 border border-white/15 rounded-full px-4 py-1.5 mb-6">
            <i className="fa-solid fa-headset text-[#2687B4] text-xs" />
            <span className="text-white/70 text-xs font-medium tracking-widest uppercase">Get In Touch</span>
          </div>
          <h1 className="text-4xl sm:text-5xl font-bold text-white mb-5">We&apos;re here to help</h1>
          <p className="text-white/60 text-lg max-w-xl mx-auto">
            Have a question or need support? Our team is ready to assist you.
          </p>
        </div>
      </section>

      <section className="py-20 bg-[#F0F3F8]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">

          {/* Contact channels */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mb-14">
            {CONTACT_CHANNELS.map((c) => (
              <div key={c.title} className="bg-white rounded-2xl border border-[#e4e9f0] p-6 flex flex-col gap-4 hover:shadow-md transition-shadow">
                <div className="w-11 h-11 rounded-xl bg-[#071D36] flex items-center justify-center">
                  <i className={`${c.icon} text-[#2687B4] text-lg`} />
                </div>
                <div className="flex-1">
                  <p className="font-bold text-[#071D36] mb-0.5">{c.title}</p>
                  <p className="text-[#2687B4] text-sm font-medium">{c.detail}</p>
                  <p className="text-[#52657A] text-xs mt-1">{c.sub}</p>
                </div>
                {c.href ? (
                  <a href={c.href} className="inline-flex items-center gap-2 text-sm font-semibold text-[#2687B4] hover:text-[#1a6a9a] transition-colors">
                    {c.cta} <i className="fa-solid fa-arrow-right text-xs" />
                  </a>
                ) : (
                  <span className="inline-flex items-center gap-2 text-sm font-medium text-[#a0aab4]">
                    <i className="fa-solid fa-wrench text-xs" /> {c.cta}
                  </span>
                )}
              </div>
            ))}
          </div>

          {/* Contact form */}
          <div className="max-w-2xl mx-auto">
            <div className="bg-white rounded-2xl border border-[#e4e9f0] p-7 sm:p-10 shadow-sm">
              {submitted ? (
                <div className="text-center py-8 space-y-4">
                  <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-green-50 border-2 border-green-200">
                    <i className="fa-solid fa-circle-check text-green-500 text-3xl" />
                  </div>
                  <h2 className="text-xl font-bold text-[#071D36]">Message received!</h2>
                  <p className="text-[#52657A] text-sm leading-relaxed max-w-sm mx-auto">
                    Thank you for reaching out. Our support team will get back to you within 24 hours.
                  </p>
                  <button
                    onClick={() => { setSubmitted(false); setForm({ name: '', email: '', topic: '', message: '' }); }}
                    className="inline-flex items-center gap-2 text-sm font-semibold text-[#2687B4] hover:text-[#1a6a9a] transition-colors mt-2"
                  >
                    <i className="fa-solid fa-rotate-left text-xs" /> Send another message
                  </button>
                </div>
              ) : (
                <>
                  <h2 className="text-xl font-bold text-[#071D36] mb-1">Send us a message</h2>
                  <p className="text-[#52657A] text-sm mb-7">Fill in the form and we&apos;ll respond as soon as possible.</p>

                  <form onSubmit={handleSubmit} noValidate className="space-y-5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="flex flex-col gap-1.5">
                        <label htmlFor="name" className="text-sm font-medium text-[#071D36]">Full name <span className="text-[#2687B4]">*</span></label>
                        <input id="name" type="text" value={form.name} onChange={set('name')} placeholder="Jane Smith" autoComplete="name" className={inputClass('name')} />
                        {errors.name && <p className="text-xs text-red-500 flex items-center gap-1"><i className="fa-solid fa-circle-exclamation text-[10px]" />{errors.name}</p>}
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <label htmlFor="email" className="text-sm font-medium text-[#071D36]">Email address <span className="text-[#2687B4]">*</span></label>
                        <input id="email" type="email" value={form.email} onChange={set('email')} placeholder="jane@example.com" autoComplete="email" className={inputClass('email')} />
                        {errors.email && <p className="text-xs text-red-500 flex items-center gap-1"><i className="fa-solid fa-circle-exclamation text-[10px]" />{errors.email}</p>}
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="topic" className="text-sm font-medium text-[#071D36]">Topic <span className="text-[#2687B4]">*</span></label>
                      <select id="topic" value={form.topic} onChange={set('topic')} className={inputClass('topic')}>
                        <option value="">Select a topic</option>
                        {TOPICS.map((t) => <option key={t} value={t}>{t}</option>)}
                      </select>
                      {errors.topic && <p className="text-xs text-red-500 flex items-center gap-1"><i className="fa-solid fa-circle-exclamation text-[10px]" />{errors.topic}</p>}
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="message" className="text-sm font-medium text-[#071D36]">Message <span className="text-[#2687B4]">*</span></label>
                      <textarea id="message" value={form.message} onChange={set('message')} rows={5} placeholder="Tell us how we can help…" className={`${inputClass('message')} resize-none`} />
                      {errors.message && <p className="text-xs text-red-500 flex items-center gap-1"><i className="fa-solid fa-circle-exclamation text-[10px]" />{errors.message}</p>}
                    </div>

                    <button type="submit" disabled={loading} className="w-full flex items-center justify-center gap-2 bg-[#071D36] hover:bg-[#102B48] disabled:opacity-55 disabled:cursor-not-allowed text-white font-semibold py-3.5 rounded-xl transition-colors text-sm">
                      {loading ? <><i className="fa-solid fa-spinner fa-spin" /> Sending…</> : <><i className="fa-solid fa-paper-plane" /> Send Message</>}
                    </button>
                  </form>
                </>
              )}
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
