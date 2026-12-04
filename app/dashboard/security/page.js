'use client';

import { useState } from 'react';
import PageHeader from '@/components/dashboard/PageHeader';
import { getSupabaseBrowserClient } from '@/lib/supabase/browserClient';

export default function SecurityPage() {
  const [pwForm, setPwForm] = useState({ current: '', newPw: '', confirm: '' });
  const [pwLoading, setPwLoading] = useState(false);
  const [pwNotif, setPwNotif] = useState(null);
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);

  const setPw = (key) => (e) => {
    setPwForm((f) => ({ ...f, [key]: e.target.value }));
    if (pwNotif) setPwNotif(null);
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setPwNotif(null);

    if (!pwForm.newPw || pwForm.newPw.length < 8) {
      setPwNotif({ type: 'error', message: 'New password must be at least 8 characters.' });
      return;
    }
    if (pwForm.newPw !== pwForm.confirm) {
      setPwNotif({ type: 'error', message: 'Passwords do not match.' });
      return;
    }

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setPwNotif({ type: 'error', message: 'Authentication service not configured.' });
      return;
    }

    setPwLoading(true);
    const { error } = await supabase.auth.updateUser({ password: pwForm.newPw });
    setPwLoading(false);

    if (error) {
      setPwNotif({ type: 'error', message: error.message });
    } else {
      setPwNotif({ type: 'success', message: 'Password updated successfully.' });
      setPwForm({ current: '', newPw: '', confirm: '' });
    }
  };

  const PasswordField = ({ id, label, value, onChange, show, onToggle, placeholder, autoComplete }) => (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-[#071D36]">{label}</label>
      <div className="relative">
        <i className="fa-solid fa-lock absolute left-3.5 top-1/2 -translate-y-1/2 text-[#a0aab4] text-sm pointer-events-none" />
        <input
          id={id}
          type={show ? 'text' : 'password'}
          value={value}
          onChange={onChange}
          placeholder={placeholder || '••••••••'}
          autoComplete={autoComplete}
          className="w-full rounded-xl border border-[#dce3ec] text-sm text-[#071D36] placeholder-[#a0aab4] pl-10 pr-11 py-3 outline-none focus:border-[#2687B4] focus:ring-2 focus:ring-[#DCECF7] transition-all"
        />
        <button
          type="button"
          onClick={onToggle}
          className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#a0aab4] hover:text-[#52657A] transition-colors"
          tabIndex={-1}
        >
          <i className={`fa-solid ${show ? 'fa-eye-slash' : 'fa-eye'} text-sm`} />
        </button>
      </div>
    </div>
  );

  return (
    <div className="max-w-2xl space-y-7">
      <PageHeader
        icon="fa-solid fa-shield-halved"
        title="Security Settings"
        subtitle="Manage your account security and authentication."
        breadcrumb={[{ label: 'Security' }]}
      />

      {/* Change password */}
      <div className="bg-white rounded-2xl border border-[#e4e9f0] p-6 sm:p-8">
        <div className="flex items-center gap-3 mb-5">
          <div className="w-10 h-10 rounded-xl bg-[#F0F3F8] flex items-center justify-center">
            <i className="fa-solid fa-key text-[#2687B4]" />
          </div>
          <div>
            <h2 className="font-semibold text-[#071D36] text-base">Change Password</h2>
            <p className="text-xs text-[#52657A]">Use a strong, unique password you don&apos;t use elsewhere.</p>
          </div>
        </div>

        {pwNotif && (
          <div role="alert" className={`flex items-start gap-3 rounded-xl px-4 py-3.5 mb-5 text-sm border ${
            pwNotif.type === 'success'
              ? 'bg-green-50 border-green-200 text-green-800'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}>
            <i className={`fa-solid mt-0.5 flex-shrink-0 ${
              pwNotif.type === 'success' ? 'fa-circle-check text-green-500' : 'fa-circle-xmark text-red-500'
            }`} />
            {pwNotif.message}
          </div>
        )}

        <form onSubmit={handlePasswordChange} className="space-y-4">
          <PasswordField
            id="newPw"
            label="New password"
            value={pwForm.newPw}
            onChange={setPw('newPw')}
            show={showNew}
            onToggle={() => setShowNew((v) => !v)}
            autoComplete="new-password"
          />
          <PasswordField
            id="confirm"
            label="Confirm new password"
            value={pwForm.confirm}
            onChange={setPw('confirm')}
            show={showNew}
            onToggle={() => setShowNew((v) => !v)}
            placeholder="Re-enter new password"
            autoComplete="new-password"
          />
          <div className="pt-2">
            <button
              type="submit"
              disabled={pwLoading || !pwForm.newPw || !pwForm.confirm}
              className="flex items-center gap-2 bg-[#071D36] hover:bg-[#102B48] disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold text-sm px-6 py-2.5 rounded-xl transition-colors"
            >
              {pwLoading ? <><i className="fa-solid fa-spinner fa-spin" /> Updating…</> : <><i className="fa-solid fa-floppy-disk" /> Update Password</>}
            </button>
          </div>
        </form>
      </div>

      {/* 2FA */}
      <div className="bg-white rounded-2xl border border-[#e4e9f0] p-6 sm:p-8">
        <div className="flex items-center gap-3 mb-5">
          <div className="w-10 h-10 rounded-xl bg-[#F0F3F8] flex items-center justify-center">
            <i className="fa-solid fa-mobile-screen text-[#2687B4]" />
          </div>
          <div>
            <h2 className="font-semibold text-[#071D36] text-base">Two-Factor Authentication</h2>
            <p className="text-xs text-[#52657A]">Add an extra layer of security to your account.</p>
          </div>
        </div>
        <div className="flex items-center gap-3 bg-[#DCECF7] border border-[#b8d8ef] rounded-xl p-4 text-sm text-[#1a5a82]">
          <i className="fa-solid fa-wrench flex-shrink-0" />
          Two-factor authentication is coming soon. We will notify you when it becomes available.
        </div>
      </div>

      {/* Active sessions */}
      <div className="bg-white rounded-2xl border border-[#e4e9f0] p-6 sm:p-8">
        <div className="flex items-center gap-3 mb-5">
          <div className="w-10 h-10 rounded-xl bg-[#F0F3F8] flex items-center justify-center">
            <i className="fa-solid fa-desktop text-[#2687B4]" />
          </div>
          <div>
            <h2 className="font-semibold text-[#071D36] text-base">Active Sessions</h2>
            <p className="text-xs text-[#52657A]">Devices currently signed in to your account.</p>
          </div>
        </div>
        <div className="flex items-center gap-4 bg-[#F0F3F8] rounded-xl p-4">
          <div className="w-9 h-9 rounded-lg bg-white border border-[#e4e9f0] flex items-center justify-center flex-shrink-0">
            <i className="fa-solid fa-desktop text-[#52657A] text-sm" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-[#071D36]">Current Session</p>
            <p className="text-xs text-[#52657A]">This device · Active now</p>
          </div>
          <span className="w-2 h-2 rounded-full bg-green-500 flex-shrink-0" />
        </div>
      </div>

      {/* Security tips */}
      <div className="bg-white rounded-2xl border border-[#e4e9f0] p-6">
        <h3 className="font-semibold text-[#071D36] text-sm mb-4 flex items-center gap-2">
          <i className="fa-solid fa-lightbulb text-[#2687B4]" />
          Security Tips
        </h3>
        <ul className="space-y-3">
          {[
            'Use a unique password that you do not use on any other website.',
            'Never share your login credentials or one-time passwords with anyone.',
            'VELTRIX will never ask for your full password via email or phone.',
            'Log out of your account when using shared or public devices.',
          ].map((tip, i) => (
            <li key={i} className="flex items-start gap-3 text-sm text-[#52657A]">
              <i className="fa-solid fa-check-circle text-green-500 text-xs mt-0.5 flex-shrink-0" />
              {tip}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
