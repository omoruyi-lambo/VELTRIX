'use client';

import { useState } from 'react';
import { checkPasswordStrength, PASSWORD_RULES } from '@/lib/auth/passwordStrength';

/**
 * Password input with:
 * - Visibility toggle
 * - Optional strength indicator (showStrength=true)
 * - Optional rule checklist (showRules=true)
 */
export default function PasswordInput({
  id,
  label,
  value,
  onChange,
  onBlur,
  error,
  required = false,
  disabled = false,
  autoComplete = 'current-password',
  showStrength = false,
  showRules = false,
  placeholder = '',
  className = '',
}) {
  const [visible, setVisible] = useState(false);
  const { score, level, passed } = checkPasswordStrength(value || '');

  const hasError = Boolean(error);

  // Strength bar segments (5 total)
  const segments = [1, 2, 3, 4, 5];

  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={id} className="text-sm font-medium text-[#10233D]">
        {label}
        {required && <span className="text-[#2687B4] ml-0.5">*</span>}
      </label>

      <div className="relative">
        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#52657A] pointer-events-none">
          <i className="fa-solid fa-lock text-sm" />
        </span>
        <input
          id={id}
          name={id}
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={onChange}
          onBlur={onBlur}
          placeholder={placeholder || (visible ? 'Enter password' : '••••••••••')}
          required={required}
          disabled={disabled}
          autoComplete={autoComplete}
          aria-invalid={hasError}
          aria-describedby={hasError ? `${id}-error` : undefined}
          className={`
            w-full rounded-xl border text-sm text-[#10233D] placeholder-[#a0aab4] bg-white
            pl-10 pr-11 py-3 outline-none transition-all
            ${hasError
              ? 'border-red-400 focus:border-red-500 focus:ring-2 focus:ring-red-100'
              : 'border-[#dce3ec] focus:border-[#2687B4] focus:ring-2 focus:ring-[#DCECF7]'}
            ${disabled ? 'opacity-50 cursor-not-allowed' : ''}
          `}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#52657A] hover:text-[#10233D] transition-colors p-0.5"
          aria-label={visible ? 'Hide password' : 'Show password'}
          tabIndex={-1}
        >
          <i className={`fa-solid ${visible ? 'fa-eye-slash' : 'fa-eye'} text-sm`} />
        </button>
      </div>

      {/* Strength bar */}
      {showStrength && value && (
        <div className="mt-1">
          <div className="flex gap-1 mb-1">
            {segments.map((seg) => (
              <div
                key={seg}
                className={`h-1 flex-1 rounded-full transition-all duration-300 ${
                  score >= seg ? level.color : 'bg-[#e8edf4]'
                }`}
              />
            ))}
          </div>
          {level.label && (
            <p className={`text-xs font-medium ${level.textColor}`}>
              Password strength: {level.label}
            </p>
          )}
        </div>
      )}

      {/* Rule checklist */}
      {showRules && value && (
        <ul className="mt-1 space-y-0.5">
          {PASSWORD_RULES.map((rule) => {
            const ok = passed.includes(rule.id);
            return (
              <li key={rule.id} className={`flex items-center gap-1.5 text-xs ${ok ? 'text-green-600' : 'text-[#52657A]'}`}>
                <i className={`fa-solid ${ok ? 'fa-circle-check' : 'fa-circle'} text-[9px] ${ok ? 'text-green-500' : 'text-[#c8d3de]'}`} />
                {rule.label}
              </li>
            );
          })}
        </ul>
      )}

      {hasError && (
        <p id={`${id}-error`} role="alert" className="text-xs text-red-500 flex items-center gap-1">
          <i className="fa-solid fa-circle-exclamation text-[10px]" />
          {error}
        </p>
      )}
    </div>
  );
}
