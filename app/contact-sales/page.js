'use client';

import { useState } from 'react';
import PublicLayout from '@/components/PublicLayout';
import Link from 'next/link';

const BUSINESS_SIZES = [
  'Sole Trader / Freelancer',
  '2 – 10 employees',
  '11 – 50 employees',
  '51 – 250 employees',
  '250+ employees',
];

const INTERESTS = [
  'Business Banking Accounts',
  'International Money Transfers',
  'Merchant Services',
  'Bulk Payments & Payroll',
  'API Integration',
  'Other',
];

export default function ContactSalesPage() {
  const [form, setForm] = useState({
    name: '', company: '', email: '', phone: '', size: '', interest: '', message: '',
  });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const set = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
    if (errors[key]) setErrors((er) => ({ ...er, [key]: undefined }));
  };

  const validate = () => {
    const e = {};
    if (!form.name.trim())    e.name    = 'Please enter your name.';
    if (!form.company.trim()) e.company = 'Please enter your company name.';
    if (!form.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email))
      e.email = 'Please enter a valid email address.';
    if (!form.size)     e.size     = 'Please select your company size.';
    if (!form.interest) e.interest = 'Please select an area of interest.';
    if (!form.message.trim() || form.message.trim().length < 10)
      e.message = 'Please provide more detail (at least 10 characters).';
    return e;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) { setErrors(validationErrors); return; }
    setLoading(true);
    await new Promise((r) => setTimeout(r, 1200));
    setLoading(false);
    setSubmitted(true);
  };

  const inputClass = (key) =>
    `w-full rounded-xl border text-sm text-[#071D36] placeholder-[#a0aab4] px-4 py-3 outline-none transition-all bg-white ${
      errors[key]
        ? 'border-red-400 focus:border-red-500 focus:ring-2 focus:ring-red-100'
        : 'border-[#dce3ec] focus:border-[#2687B4] focus:ring-2 focus:ring-[#DCECF7]'
    }`;

  return (
    <PublicLayout>
      {/* Hero */}
      <section className="bg-[#071D36] pt-20 pb-24 relative overflow-hidden">
        <div
          className="absolute inset-0 opacity-[0.03]"
          style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, white 1px, transparent 0)', backgroundSize: '28px 28px' }}
          aria-hidden="true"
        />
        <div className="relative max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <div className="inline-flex items-center gap-2 bg-white/10 border border-white/15 rounded-full px-4 py-1.5 mb-6">
            <i className="fa-solid fa-briefcase text-[#2687B4] text-xs" />
            <span className="text-white/70 text-xs font-medium tracking-widest uppercase">Business Enquiries</span>
          </div>
          <h1 className="text-4xl sm:text-5xl font-bold text-white mb-5">Talk to our business team</h1>
          <p className="text-white/60 text-lg max-w-xl mx-auto">
            Interested in VELTRIX business banking? Tell us about your business and we will get back to you to discuss how we can help.
          </p>
        </div>
      </section>

      <section className="py-20 bg-[#F0F3F8]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">

            {/* Sidebar */}
            <div className="space-y-5">
              <div className="bg-white rounded-2xl border border-[#e4e9f0] p-6">
                <div className="w-10 h-10 rounded-xl bg-[#071D36] flex items-center justify-center mb-4">
                  <i className="fa-solid fa-envelope text-[#2687B4]" />
                </div>
                <p className="font-bold text-[#071D36] mb-1">Email Sales</p>
                <a href="mailto:business@veltrix.com" className="text-[#2687B4] text-sm font-medium hover:underline">
                  business@veltrix.com
                </a>
                <p className="text-[#52657A] text-xs mt-1">Response within 1 business day</p>
              </div>

              <div className="bg-white rounded-2xl border border-[#e4e9f0] p-6">
                <div className="w-10 h-10 rounded-xl bg-[#071D36] flex items-center justify-center mb-4">
                  <i className="fa-solid fa-phone text-[#2687B4]" />
                </div>
                <p className="font-bold text-[#071D36] mb-1">Call Sales</p>
                <a href="tel:+442000000001" className="text-[#2687B4] text-sm font-medium hover:underline">
                  +44 20 0000 0001
                </a>
                <p className="text-[#52657A] text-xs mt-1">Mon–Fri, 9am–6pm GMT</p>
              </div>

              <div className="bg-[#DCECF7] border border-[#b8d8ef] rounded-2xl p-5">
                <p className="text-xs font-semibold text-[#1a5a82] uppercase tracking-wider mb-2">Personal banking?</p>
                <p className="text-sm text-[#52657A] mb-3">Looking for a personal account instead?</p>
                <Link
                  href="/contact"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#2687B4] hover:text-[#1a6a9a] transition-colors"
                >
                  General Contact <i className="fa-solid fa-arrow-right text-xs" />
                </Link>
              </div>
            </div>

            {/* Form */}
            <div className="lg:col-span-2">
              <div className="bg-white rounded-2xl border border-[#e4e9f0] p-7 sm:p-10 shadow-sm">
                {submitted ? (
                  <div className="text-center py-8 space-y-4">
                    <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-green-50 border-2 border-green-200">
                      <i className="fa-solid fa-circle-check text-green-500 text-3xl" />
                    </div>
                    <h2 className="text-xl font-bold text-[#071D36]">Enquiry received!</h2>
                    <p className="text-[#52657A] text-sm leading-relaxed max-w-sm mx-auto">
                      Thank you for your interest in VELTRIX business banking. Our sales team will contact you within 1 business day.
                    </p>
                    <button
                      onClick={() => { setSubmitted(false); setForm({ name: '', company: '', email: '', phone: '', size: '', interest: '', message: '' }); }}
                      className="inline-flex items-center gap-2 text-sm font-semibold text-[#2687B4] hover:text-[#1a6a9a] transition-colors mt-2"
                    >
                      <i className="fa-solid fa-rotate-left text-xs" /> Submit another enquiry
                    </button>
                  </div>
                ) : (
                  <>
                    <h2 className="text-xl font-bold text-[#071D36] mb-1">Business enquiry form</h2>
                    <p className="text-[#52657A] text-sm mb-7">Fill in the details below and our business team will be in touch.</p>

                    <form onSubmit={handleSubmit} noValidate className="space-y-5">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="flex flex-col gap-1.5">
                          <label htmlFor="name" className="text-sm font-medium text-[#071D36]">Full name <span className="text-[#2687B4]">*</span></label>
                          <input id="name" type="text" value={form.name} onChange={set('name')} placeholder="Jane Smith" className={inputClass('name')} />
                          {errors.name && <p className="text-xs text-red-500 flex items-center gap-1"><i className="fa-solid fa-circle-exclamation text-[10px]" />{errors.name}</p>}
                        </div>
                        <div className="flex flex-col gap-1.5">
                          <label htmlFor="company" className="text-sm font-medium text-[#071D36]">Company name <span className="text-[#2687B4]">*</span></label>
                          <input id="company" type="text" value={form.company} onChange={set('company')} placeholder="Acme Ltd" className={inputClass('company')} />
                          {errors.company && <p className="text-xs text-red-500 flex items-center gap-1"><i className="fa-solid fa-circle-exclamation text-[10px]" />{errors.company}</p>}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="flex flex-col gap-1.5">
                          <label htmlFor="email" className="text-sm font-medium text-[#071D36]">Business email <span className="text-[#2687B4]">*</span></label>
                          <input id="email" type="email" value={form.email} onChange={set('email')} placeholder="jane@company.com" className={inputClass('email')} />
                          {errors.email && <p className="text-xs text-red-500 flex items-center gap-1"><i className="fa-solid fa-circle-exclamation text-[10px]" />{errors.email}</p>}
                        </div>
                        <div className="flex flex-col gap-1.5">
                          <label htmlFor="phone" className="text-sm font-medium text-[#071D36]">Phone number</label>
                          <input id="phone" type="tel" value={form.phone} onChange={set('phone')} placeholder="+44 20 0000 0000" className={inputClass('phone')} />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="flex flex-col gap-1.5">
                          <label htmlFor="size" className="text-sm font-medium text-[#071D36]">Company size <span className="text-[#2687B4]">*</span></label>
                          <select id="size" value={form.size} onChange={set('size')} className={inputClass('size')}>
                            <option value="">Select size</option>
                            {BUSINESS_SIZES.map((s) => <option key={s} value={s}>{s}</option>)}
                          </select>
                          {errors.size && <p className="text-xs text-red-500 flex items-center gap-1"><i className="fa-solid fa-circle-exclamation text-[10px]" />{errors.size}</p>}
                        </div>
                        <div className="flex flex-col gap-1.5">
                          <label htmlFor="interest" className="text-sm font-medium text-[#071D36]">Area of interest <span className="text-[#2687B4]">*</span></label>
                          <select id="interest" value={form.interest} onChange={set('interest')} className={inputClass('interest')}>
                            <option value="">Select interest</option>
                            {INTERESTS.map((i) => <option key={i} value={i}>{i}</option>)}
                          </select>
                          {errors.interest && <p className="text-xs text-red-500 flex items-center gap-1"><i className="fa-solid fa-circle-exclamation text-[10px]" />{errors.interest}</p>}
                        </div>
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <label htmlFor="message" className="text-sm font-medium text-[#071D36]">Tell us more <span className="text-[#2687B4]">*</span></label>
                        <textarea id="message" value={form.message} onChange={set('message')} rows={4} placeholder="Describe your business needs…" className={`${inputClass('message')} resize-none`} />
                        {errors.message && <p className="text-xs text-red-500 flex items-center gap-1"><i className="fa-solid fa-circle-exclamation text-[10px]" />{errors.message}</p>}
                      </div>

                      <button type="submit" disabled={loading} className="w-full flex items-center justify-center gap-2 bg-[#071D36] hover:bg-[#102B48] disabled:opacity-55 disabled:cursor-not-allowed text-white font-semibold py-3.5 rounded-xl transition-colors text-sm">
                        {loading
                          ? <><i className="fa-solid fa-spinner fa-spin" /> Sending…</>
                          : <><i className="fa-solid fa-paper-plane" /> Submit Business Enquiry</>}
                      </button>
                    </form>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
