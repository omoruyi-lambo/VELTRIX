'use client';

import { useEffect, useState } from 'react';
import PageHeader from '@/components/dashboard/PageHeader';
import { getSupabaseBrowserClient } from '@/lib/supabase/browserClient';
import { COUNTRIES } from '@/lib/auth/countries';

export default function ProfilePage() {
  const [user, setUser] = useState(null);
  const [form, setForm] = useState({ first_name: '', last_name: '', phone: '', country_code: '' });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notification, setNotification] = useState(null);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) { setLoading(false); return; }

    async function load() {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { setLoading(false); return; }
      setUser(session.user);
      const { data } = await supabase
        .from('profiles')
        .select('first_name, last_name, phone, country_code, created_at')
        .eq('id', session.user.id)
        .single();
      if (data) {
        setForm({
          first_name:   data.first_name  || '',
          last_name:    data.last_name   || '',
          phone:        data.phone       || '',
          country_code: data.country_code || '',
        });
      }
      setLoading(false);
    }
    load();
  }, []);

  const set = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
    setDirty(true);
    if (notification) setNotification(null);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.first_name.trim() || !form.last_name.trim()) {
      setNotification({ type: 'error', message: 'First name and last name are required.' });
      return;
    }
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    setSaving(true);
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) { setSaving(false); return; }

    const { error } = await supabase
      .from('profiles')
      .update({
        first_name:   form.first_name.trim(),
        last_name:    form.last_name.trim(),
        phone:        form.phone.trim(),
        country_code: form.country_code,
      })
      .eq('id', session.user.id);

    setSaving(false);
    if (error) {
      setNotification({ type: 'error', message: error.message });
    } else {
      setNotification({ type: 'success', message: 'Profile updated successfully.' });
      setDirty(false);
    }
  };

  const countryName = COUNTRIES.find((c) => c.code === form.country_code)?.name || '—';
  const initials = `${form.first_name?.[0] || ''}${form.last_name?.[0] || ''}`.toUpperCase() || '?';
  const memberSince = user?.created_at
    ? new Date(user.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
    : '—';

  if (loading) {
    return (
      <div className="max-w-2xl animate-pulse space-y-6">
        <div className="h-16 bg-white rounded-2xl border border-[#e4e9f0]" />
        <div className="h-80 bg-white rounded-2xl border border-[#e4e9f0]" />
      </div>
    );
  }

  return (
    <div className="max-w-2xl space-y-7">
      <PageHeader
        icon="fa-solid fa-user-circle"
        title="My Profile"
        subtitle="View and update your personal information."
        breadcrumb={[{ label: 'My Profile' }]}
      />

      {/* Avatar + summary */}
      <div className="bg-white rounded-2xl border border-[#e4e9f0] p-6 flex items-center gap-5">
        <div className="w-16 h-16 rounded-2xl bg-[#071D36] flex items-center justify-center text-white text-xl font-bold flex-shrink-0">
          {initials}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-lg font-bold text-[#071D36] truncate">
            {form.first_name || form.last_name ? `${form.first_name} ${form.last_name}`.trim() : 'Your Name'}
          </p>
          <p className="text-sm text-[#52657A] truncate">{user?.email}</p>
          <p className="text-xs text-[#a0aab4] mt-1">Member since {memberSince}</p>
        </div>
      </div>

      {/* Notification */}
      {notification && (
        <div role="alert" className={`flex items-start gap-3 rounded-xl px-4 py-3.5 text-sm border ${
          notification.type === 'success'
            ? 'bg-green-50 border-green-200 text-green-800'
            : 'bg-red-50 border-red-200 text-red-700'
        }`}>
          <i className={`fa-solid mt-0.5 flex-shrink-0 ${
            notification.type === 'success' ? 'fa-circle-check text-green-500' : 'fa-circle-xmark text-red-500'
          }`} />
          {notification.message}
        </div>
      )}

      {/* Form */}
      <form onSubmit={handleSave} className="bg-white rounded-2xl border border-[#e4e9f0] p-6 sm:p-8 space-y-5">
        <h2 className="text-base font-semibold text-[#071D36] mb-1">Personal Information</h2>
        <p className="text-xs text-[#52657A] mb-5">
          You may update your name, phone and country. Email address changes require identity verification — contact support.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {[
            { id: 'first_name', label: 'First name', placeholder: 'Jane', required: true },
            { id: 'last_name',  label: 'Last name',  placeholder: 'Smith', required: true },
          ].map(({ id, label, placeholder, required }) => (
            <div key={id} className="flex flex-col gap-1.5">
              <label htmlFor={id} className="text-sm font-medium text-[#071D36]">
                {label}{required && <span className="text-[#2687B4] ml-0.5">*</span>}
              </label>
              <input
                id={id}
                type="text"
                value={form[id]}
                onChange={set(id)}
                placeholder={placeholder}
                className="w-full rounded-xl border border-[#dce3ec] text-sm text-[#071D36] placeholder-[#a0aab4] px-4 py-3 outline-none focus:border-[#2687B4] focus:ring-2 focus:ring-[#DCECF7] transition-all"
              />
            </div>
          ))}
        </div>

        {/* Email — read-only */}
        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-medium text-[#071D36]">Email address</label>
          <div className="flex items-center gap-3 w-full rounded-xl border border-[#dce3ec] bg-[#F8FAFC] px-4 py-3">
            <i className="fa-solid fa-envelope text-[#a0aab4] text-sm" />
            <span className="text-sm text-[#52657A] flex-1 truncate">{user?.email}</span>
            <span className="text-xs text-[#a0aab4] bg-[#F0F3F8] px-2 py-0.5 rounded-lg">Read-only</span>
          </div>
        </div>

        {/* Phone */}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="phone" className="text-sm font-medium text-[#071D36]">Phone number</label>
          <input
            id="phone"
            type="tel"
            value={form.phone}
            onChange={set('phone')}
            placeholder="+44 7700 900000"
            className="w-full rounded-xl border border-[#dce3ec] text-sm text-[#071D36] placeholder-[#a0aab4] px-4 py-3 outline-none focus:border-[#2687B4] focus:ring-2 focus:ring-[#DCECF7] transition-all"
          />
        </div>

        {/* Country — select */}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="country" className="text-sm font-medium text-[#071D36]">Country of residence</label>
          <select
            id="country"
            value={form.country_code}
            onChange={set('country_code')}
            className="w-full rounded-xl border border-[#dce3ec] text-sm text-[#071D36] px-4 py-3 outline-none focus:border-[#2687B4] focus:ring-2 focus:ring-[#DCECF7] transition-all bg-white"
          >
            <option value="">Select country</option>
            {COUNTRIES.map((c) => (
              <option key={c.code} value={c.code}>{c.name}</option>
            ))}
          </select>
        </div>

        {/* Save */}
        <div className="flex items-center justify-between pt-2 border-t border-[#f0f3f8]">
          <p className="text-xs text-[#a0aab4]">* Required fields</p>
          <button
            type="submit"
            disabled={saving || !dirty}
            className="flex items-center gap-2 bg-[#071D36] hover:bg-[#102B48] disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold text-sm px-6 py-2.5 rounded-xl transition-colors"
          >
            {saving ? <><i className="fa-solid fa-spinner fa-spin" /> Saving…</> : <><i className="fa-solid fa-floppy-disk" /> Save Changes</>}
          </button>
        </div>
      </form>
    </div>
  );
}
