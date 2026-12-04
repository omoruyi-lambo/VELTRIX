'use client';

import { useState } from 'react';
import Link from 'next/link';
import PublicLayout from '@/components/PublicLayout';

const PRODUCTS = [
  'Business Banking Accounts',
  'International Transfers',
  'Share Trading',
  'Financial Planning Tools',
  'Savings Accounts',
  'Merchant Services',
  'API Integration',
  'Other',
];

export default function RegisterInterestPage() {
  const [form, setForm] = useState({ name: '', email: '', phone: '', products: [], message: '' });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const set = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
    if (errors[key]) setErrors((er) => ({ ...er, [key]: undefined }));
  };

  const toggleProduct = (product) => {
    setForm((f) => ({
      ...f,
      products: f.products.includes(product)
        ? f.products.filter((p) => p !== product)
        : [...f.products, product],
    }));
    if (errors.products) setErrors((er) => ({ ...er, products: undefined }));
  };

  const validate = () => {
    const e = {};
    if (!form.name.trim())  e.name  = 'Please enter your name.';
    if (!form.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email))
      e.email = 'Please enter a valid email address.';
    if (form.products.length === 0)
      e.products = 'Please select at least one product you are interested in.';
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
            <i className="fa-solid fa-bell text-[#2687B4] text-xs" />
            <span className="text-white/70 text-xs font-medium tracking-widest uppercase">Register Interest</span>
          </div>
          <h1 className="text-4xl sm:text-5xl font-bold text-white mb-5">Be first to know</h1>
          <p className="text-white/60 text-lg max-w-xl mx-auto leading-relaxed">
            Several VELTRIX features are coming soon. Register your interest and we will notify you as soon as they become available.
          </p>
        </div>
      </section>

      <section className="py-16 bg-[#F0F3F8]">
        <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8">

          {/* Coming soon products */}
          <div className="bg-white rounded-2xl border border-[#e4e9f0] p-6 mb-6 shadow-sm">
            <h2 className="font-bold text-[#071D36] mb-4 text-base">Products launching soon</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                { icon: 'fa-solid fa-building',              label: 'Business Banking' },
                { icon: 'fa-solid fa-arrow-right-arrow-left',label: 'Money Transfers' },
                { icon: 'fa-solid fa-chart-candlestick',     label: 'Share Trading' },
                { icon: 'fa-solid fa-clipboard-list',        label: 'Financial Planning' },
                { icon: 'fa-solid fa-piggy-bank',            label: 'Savings Accounts' },
                { icon: 'fa-solid fa-store',                 label: 'Merchant Services' },
              ].map((item) => (
                <div key={item.label} className="flex items-center gap-3 bg-[#F0F3F8] rounded-xl p-3.5">
                  <div className="w-8 h-8 rounded-lg bg-[#DCECF7] flex items-center justify-center flex-shrink-0">
                    <i className={`${item.icon} text-[#2687B4] text-sm`} />
                  </div>
                  <span className="text-sm font-medium text-[#071D36]">{item.label}</span>
                  <span className="ml-auto text-xs font-semibold text-[#2687B4] bg-[#DCECF7] px-2 py-0.5 rounded-full">Soon</span>
                </div>
              ))}
            </div>
          </div>

          {/* Form */}
          <div className="bg-white rounded-2xl border border-[#e4e9f0] p-7 sm:p-10 shadow-sm">
            {submitted ? (
              <div className="text-center py-8 space-y-4">
                <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-green-50 border-2 border-green-200">
                  <i className="fa-solid fa-circle-check text-green-500 text-3xl" />
                </div>
                <h2 className="text-xl font-bold text-[#071D36]">You&apos;re on the list!</h2>
                <p className="text-[#52657A] text-sm leading-relaxed max-w-sm mx-auto">
                  Thank you, <strong>{form.name}</strong>. We will notify you at <strong>{form.email}</strong> as soon as your selected products become available.
                </p>
                <div className="flex flex-wrap justify-center gap-3 pt-2">
                  <Link href="/" className="inline-flex items-center gap-2 bg-[#071D36] hover:bg-[#102B48] text-white font-semibold px-5 py-2.5 rounded-xl text-sm transition-colors">
                    <i className="fa-solid fa-house text-xs" /> Back to Home
                  </Link>
                  <Link href="/register" className="inline-flex items-center gap-2 border border-[#e4e9f0] hover:border-[#2687B4] text-[#52657A] hover:text-[#2687B4] font-semibold px-5 py-2.5 rounded-xl text-sm transition-colors">
                    Open an Account
                  </Link>
                </div>
              </div>
            ) : (
              <>
                <h2 className="text-xl font-bold text-[#071D36] mb-1">Register your interest</h2>
                <p className="text-[#52657A] text-sm mb-7">Fill in your details and select the products you are waiting for.</p>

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
                    <label htmlFor="phone" className="text-sm font-medium text-[#071D36]">Phone number <span className="text-[#52657A] font-normal">(optional)</span></label>
                    <input id="phone" type="tel" value={form.phone} onChange={set('phone')} placeholder="+44 7700 900000" autoComplete="tel" className={inputClass('phone')} />
                  </div>

                  {/* Product checkboxes */}
                  <div className="flex flex-col gap-2">
                    <p className="text-sm font-medium text-[#071D36]">Products you&apos;re interested in <span className="text-[#2687B4]">*</span></p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {PRODUCTS.map((product) => (
                        <label
                          key={product}
                          className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-all ${
                            form.products.includes(product)
                              ? 'border-[#2687B4] bg-[#DCECF7]'
                              : 'border-[#dce3ec] bg-white hover:border-[#b8d8ef]'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={form.products.includes(product)}
                            onChange={() => toggleProduct(product)}
                            className="w-4 h-4 accent-[#2687B4] flex-shrink-0"
                          />
                          <span className={`text-sm font-medium ${form.products.includes(product) ? 'text-[#071D36]' : 'text-[#52657A]'}`}>
                            {product}
                          </span>
                        </label>
                      ))}
                    </div>
                    {errors.products && <p className="text-xs text-red-500 flex items-center gap-1 mt-1"><i className="fa-solid fa-circle-exclamation text-[10px]" />{errors.products}</p>}
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="message" className="text-sm font-medium text-[#071D36]">Additional comments <span className="text-[#52657A] font-normal">(optional)</span></label>
                    <textarea id="message" value={form.message} onChange={set('message')} rows={3} placeholder="Tell us anything else that would help us prioritise…" className={`${inputClass('message')} resize-none`} />
                  </div>

                  <button type="submit" disabled={loading} className="w-full flex items-center justify-center gap-2 bg-[#071D36] hover:bg-[#102B48] disabled:opacity-55 disabled:cursor-not-allowed text-white font-semibold py-3.5 rounded-xl transition-colors text-sm">
                    {loading
                      ? <><i className="fa-solid fa-spinner fa-spin" /> Submitting…</>
                      : <><i className="fa-solid fa-bell" /> Register My Interest</>}
                  </button>
                </form>
              </>
            )}
          </div>

          <p className="text-center text-xs text-[#52657A] mt-5">
            Already have an account?{' '}
            <Link href="/login" className="text-[#2687B4] font-semibold hover:underline">Sign in</Link>
            {' '}·{' '}
            <Link href="/register" className="text-[#2687B4] font-semibold hover:underline">Open an account</Link>
          </p>
        </div>
      </section>
    </PublicLayout>
  );
}
