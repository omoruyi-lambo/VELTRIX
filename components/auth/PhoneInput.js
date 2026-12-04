'use client';

import { useState, useRef, useEffect } from 'react';
import { COUNTRIES, getFlagUrl } from '@/lib/auth/countries';

/**
 * International phone input with country calling code selector.
 * Returns full number via onChange(fullNumber) e.g. "+441234567890"
 */
export default function PhoneInput({
  id,
  label,
  value = '',
  onChange,
  error,
  required = false,
  disabled = false,
  defaultCountryCode = 'GB',
  className = '',
}) {
  const [dialOpen, setDialOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedCountry, setSelectedCountry] = useState(
    COUNTRIES.find((c) => c.code === defaultCountryCode) || COUNTRIES[0]
  );
  const [localNumber, setLocalNumber] = useState(value.replace(/^\+\d+\s*/, '') || '');
  const containerRef = useRef(null);
  const searchRef = useRef(null);

  const filtered = search.trim()
    ? COUNTRIES.filter((c) =>
        c.name.toLowerCase().includes(search.toLowerCase()) ||
        c.calling.includes(search)
      )
    : COUNTRIES;

  // Close on outside click
  useEffect(() => {
    function handleClick(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setDialOpen(false);
        setSearch('');
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  useEffect(() => {
    if (dialOpen) setTimeout(() => searchRef.current?.focus(), 50);
  }, [dialOpen]);

  const handleNumberChange = (e) => {
    const raw = e.target.value.replace(/[^\d\s\-\(\)]/g, '');
    setLocalNumber(raw);
    onChange(`${selectedCountry.calling} ${raw}`.trim());
  };

  const selectCountry = (country) => {
    setSelectedCountry(country);
    setDialOpen(false);
    setSearch('');
    onChange(`${country.calling} ${localNumber}`.trim());
  };

  const hasError = Boolean(error);

  return (
    <div className={`flex flex-col gap-1.5 ${className}`} ref={containerRef}>
      <label htmlFor={`${id}-number`} className="text-sm font-medium text-[#10233D]">
        {label}
        {required && <span className="text-[#2687B4] ml-0.5">*</span>}
      </label>

      <div className={`flex rounded-xl border overflow-visible transition-all
        ${hasError ? 'border-red-400' : 'border-[#dce3ec] focus-within:border-[#2687B4] focus-within:ring-2 focus-within:ring-[#DCECF7]'}
        ${disabled ? 'opacity-50' : ''}
        bg-white`}
      >
        {/* Dial code picker */}
        <div className="relative flex-shrink-0">
          <button
            type="button"
            disabled={disabled}
            onClick={() => !disabled && setDialOpen((o) => !o)}
            aria-haspopup="listbox"
            aria-expanded={dialOpen}
            className={`flex items-center gap-1.5 px-3 py-3 border-r border-[#dce3ec] transition-colors
              ${disabled ? 'cursor-not-allowed' : 'cursor-pointer hover:bg-[#F0F3F8]'}
              rounded-l-xl`}
          >
            <img
              src={getFlagUrl(selectedCountry.flag, 40)}
              alt={selectedCountry.name}
              width={20}
              height={14}
              className="rounded-sm border border-[#e8edf4] object-cover"
              style={{ width: 20, height: 14 }}
            />
            <span className="text-sm text-[#10233D] font-medium whitespace-nowrap">
              {selectedCountry.calling}
            </span>
            <i className={`fa-solid fa-chevron-down text-[#52657A] text-[9px] transition-transform ${dialOpen ? 'rotate-180' : ''}`} />
          </button>

          {/* Dropdown */}
          {dialOpen && (
            <div className="absolute top-full left-0 mt-1 w-64 bg-white rounded-xl border border-[#dce3ec] shadow-xl z-50 overflow-hidden">
              <div className="p-2.5 border-b border-[#f0f3f8]">
                <div className="relative">
                  <i className="fa-solid fa-magnifying-glass absolute left-3 top-1/2 -translate-y-1/2 text-[#a0aab4] text-xs" />
                  <input
                    ref={searchRef}
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search country or code..."
                    className="w-full pl-8 pr-3 py-2 text-sm border border-[#dce3ec] rounded-lg outline-none focus:border-[#2687B4] text-[#10233D] placeholder-[#a0aab4]"
                  />
                </div>
              </div>
              <ul role="listbox" className="max-h-52 overflow-y-auto">
                {filtered.map((country) => (
                  <li
                    key={country.code}
                    role="option"
                    aria-selected={selectedCountry.code === country.code}
                    onClick={() => selectCountry(country)}
                    className={`flex items-center gap-2.5 px-3 py-2.5 text-sm cursor-pointer transition-colors
                      ${selectedCountry.code === country.code ? 'bg-[#DCECF7]' : 'hover:bg-[#F0F3F8]'}
                    `}
                  >
                    <img
                      src={getFlagUrl(country.flag, 40)}
                      alt={country.name}
                      width={20}
                      height={14}
                      className="rounded-sm border border-[#e8edf4] object-cover flex-shrink-0"
                      style={{ width: 20, height: 14 }}
                    />
                    <span className="flex-1 truncate text-[#10233D]">{country.name}</span>
                    <span className="text-[#52657A] text-xs flex-shrink-0">{country.calling}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Number input */}
        <input
          id={`${id}-number`}
          name={id}
          type="tel"
          inputMode="tel"
          value={localNumber}
          onChange={handleNumberChange}
          disabled={disabled}
          placeholder="Phone number"
          required={required}
          aria-invalid={hasError}
          className="flex-1 px-3 py-3 text-sm text-[#10233D] placeholder-[#a0aab4] outline-none bg-transparent rounded-r-xl min-w-0"
        />
      </div>

      {hasError && (
        <p role="alert" className="text-xs text-red-500 flex items-center gap-1">
          <i className="fa-solid fa-circle-exclamation text-[10px]" />
          {error}
        </p>
      )}
    </div>
  );
}
