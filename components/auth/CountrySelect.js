'use client';

import { useState, useRef, useEffect } from 'react';
import { COUNTRIES, getFlagUrl } from '@/lib/auth/countries';

/**
 * Searchable country selector with flags.
 * Returns the selected country object via onChange(country).
 */
export default function CountrySelect({
  id,
  label,
  value,       // country code string e.g. 'GB'
  onChange,    // (country) => void
  error,
  required = false,
  disabled = false,
  className = '',
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const containerRef = useRef(null);
  const searchRef = useRef(null);

  const selected = COUNTRIES.find((c) => c.code === value) || null;

  const filtered = search.trim()
    ? COUNTRIES.filter((c) =>
        c.name.toLowerCase().includes(search.toLowerCase()) ||
        c.code.toLowerCase().includes(search.toLowerCase())
      )
    : COUNTRIES;

  // Close on outside click
  useEffect(() => {
    function handleClick(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
        setSearch('');
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  // Focus search when opens
  useEffect(() => {
    if (open) {
      setTimeout(() => searchRef.current?.focus(), 50);
    }
  }, [open]);

  const hasError = Boolean(error);

  return (
    <div className={`flex flex-col gap-1.5 ${className}`} ref={containerRef}>
      <label htmlFor={`${id}-btn`} className="text-sm font-medium text-[#10233D]">
        {label}
        {required && <span className="text-[#2687B4] ml-0.5">*</span>}
      </label>

      {/* Trigger */}
      <button
        id={`${id}-btn`}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-invalid={hasError}
        onClick={() => !disabled && setOpen((o) => !o)}
        className={`
          w-full flex items-center justify-between gap-2 rounded-xl border text-sm bg-white
          px-4 py-3 text-left outline-none transition-all
          ${hasError
            ? 'border-red-400 focus:border-red-500 focus:ring-2 focus:ring-red-100'
            : open
            ? 'border-[#2687B4] ring-2 ring-[#DCECF7]'
            : 'border-[#dce3ec] hover:border-[#b0bec8]'}
          ${disabled ? 'opacity-50 cursor-not-allowed bg-[#f8fafc]' : 'cursor-pointer'}
        `}
      >
        <span className="flex items-center gap-2.5 min-w-0">
          {selected ? (
            <>
              <img
                src={getFlagUrl(selected.flag, 40)}
                alt={selected.name}
                width={22}
                height={16}
                className="rounded-sm border border-[#e8edf4] object-cover flex-shrink-0"
                style={{ width: 22, height: 16 }}
              />
              <span className="text-[#10233D] truncate">{selected.name}</span>
            </>
          ) : (
            <span className="text-[#a0aab4]">Select your country</span>
          )}
        </span>
        <i className={`fa-solid fa-chevron-down text-[#52657A] text-xs flex-shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {/* Dropdown */}
      {open && (
        <div className="relative z-50">
          <div className="absolute top-1 left-0 right-0 bg-white rounded-xl border border-[#dce3ec] shadow-xl overflow-hidden">
            {/* Search */}
            <div className="p-2.5 border-b border-[#f0f3f8]">
              <div className="relative">
                <i className="fa-solid fa-magnifying-glass absolute left-3 top-1/2 -translate-y-1/2 text-[#a0aab4] text-xs" />
                <input
                  ref={searchRef}
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search country..."
                  className="w-full pl-8 pr-3 py-2 text-sm border border-[#dce3ec] rounded-lg outline-none focus:border-[#2687B4] focus:ring-1 focus:ring-[#DCECF7] text-[#10233D] placeholder-[#a0aab4]"
                />
              </div>
            </div>

            {/* List */}
            <ul
              role="listbox"
              aria-label="Countries"
              className="max-h-56 overflow-y-auto"
            >
              {filtered.length === 0 ? (
                <li className="px-4 py-3 text-sm text-[#52657A] text-center">No countries found</li>
              ) : (
                filtered.map((country) => (
                  <li
                    key={country.code}
                    role="option"
                    aria-selected={value === country.code}
                    onClick={() => {
                      onChange(country);
                      setOpen(false);
                      setSearch('');
                    }}
                    className={`flex items-center gap-3 px-4 py-2.5 text-sm cursor-pointer transition-colors
                      ${value === country.code
                        ? 'bg-[#DCECF7] text-[#10233D]'
                        : 'text-[#10233D] hover:bg-[#F0F3F8]'}
                    `}
                  >
                    <img
                      src={getFlagUrl(country.flag, 40)}
                      alt={country.name}
                      width={22}
                      height={16}
                      className="rounded-sm border border-[#e8edf4] object-cover flex-shrink-0"
                      style={{ width: 22, height: 16 }}
                    />
                    <span className="flex-1 truncate">{country.name}</span>
                    <span className="text-[#52657A] text-xs flex-shrink-0">{country.code}</span>
                    {value === country.code && (
                      <i className="fa-solid fa-check text-[#2687B4] text-xs" />
                    )}
                  </li>
                ))
              )}
            </ul>
          </div>
        </div>
      )}

      {hasError && (
        <p role="alert" className="text-xs text-red-500 flex items-center gap-1">
          <i className="fa-solid fa-circle-exclamation text-[10px]" />
          {error}
        </p>
      )}
    </div>
  );
}
