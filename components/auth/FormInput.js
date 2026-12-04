'use client';

/**
 * Reusable accessible form input.
 * Supports leading icon, error message, and optional helper text.
 */
export default function FormInput({
  id,
  label,
  type = 'text',
  placeholder = '',
  value,
  onChange,
  onBlur,
  error,
  helper,
  icon,
  required = false,
  disabled = false,
  autoComplete,
  inputMode,
  maxLength,
  className = '',
  ...rest
}) {
  const hasError = Boolean(error);

  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label
        htmlFor={id}
        className="text-sm font-medium text-[#10233D]"
      >
        {label}
        {required && <span className="text-[#2687B4] ml-0.5">*</span>}
      </label>

      <div className="relative">
        {icon && (
          <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#52657A] pointer-events-none">
            <i className={`${icon} text-sm`} />
          </span>
        )}
        <input
          id={id}
          name={id}
          type={type}
          value={value}
          onChange={onChange}
          onBlur={onBlur}
          placeholder={placeholder}
          required={required}
          disabled={disabled}
          autoComplete={autoComplete}
          inputMode={inputMode}
          maxLength={maxLength}
          aria-invalid={hasError}
          aria-describedby={hasError ? `${id}-error` : helper ? `${id}-helper` : undefined}
          className={`
            w-full rounded-xl border text-sm text-[#10233D] placeholder-[#a0aab4] bg-white
            px-4 py-3 outline-none transition-all
            ${icon ? 'pl-10' : ''}
            ${hasError
              ? 'border-red-400 focus:border-red-500 focus:ring-2 focus:ring-red-100'
              : 'border-[#dce3ec] focus:border-[#2687B4] focus:ring-2 focus:ring-[#DCECF7]'}
            ${disabled ? 'opacity-50 cursor-not-allowed bg-[#f8fafc]' : ''}
          `}
          {...rest}
        />
      </div>

      {hasError && (
        <p id={`${id}-error`} role="alert" className="text-xs text-red-500 flex items-center gap-1">
          <i className="fa-solid fa-circle-exclamation text-[10px]" />
          {error}
        </p>
      )}
      {!hasError && helper && (
        <p id={`${id}-helper`} className="text-xs text-[#52657A]">
          {helper}
        </p>
      )}
    </div>
  );
}
