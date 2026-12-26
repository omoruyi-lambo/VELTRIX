/**
 * SORELO — IBAN normalization and validation.
 * Client-safe and server-safe (no Node APIs).
 *
 * Validation checks:
 *   1. Normalization (spaces removed, uppercase).
 *   2. Country prefix against the IBAN country registry.
 *   3. Country-specific IBAN length and basic structure.
 *   4. MOD-97 checksum.
 *
 * A valid checksum only proves the IBAN format is correct. It does not prove
 * account ownership or account activity.
 */

export const IBAN_COUNTRY_SPECS = {
  AD: { length: 24 },
  AE: { length: 23 },
  AL: { length: 28 },
  AT: { length: 20, bban: /^\d{16}$/ },
  AZ: { length: 28 },
  BA: { length: 20 },
  BE: { length: 16, bban: /^\d{12}$/ },
  BG: { length: 22 },
  BH: { length: 22 },
  BI: { length: 27 },
  BR: { length: 29 },
  BY: { length: 28 },
  CH: { length: 21, bban: /^\d{5}[A-Z0-9]{12}$/ },
  CR: { length: 22 },
  CY: { length: 28 },
  CZ: { length: 24 },
  DE: { length: 22, bban: /^\d{18}$/ },
  DJ: { length: 27 },
  DK: { length: 18, bban: /^\d{14}$/ },
  DO: { length: 28 },
  EE: { length: 20 },
  EG: { length: 29 },
  ES: { length: 24, bban: /^\d{20}$/ },
  FI: { length: 18, bban: /^\d{14}$/ },
  FK: { length: 18 },
  FO: { length: 18 },
  FR: { length: 27, bban: /^\d{10}[A-Z0-9]{11}\d{2}$/ },
  GB: { length: 22, bban: /^[A-Z]{4}\d{14}$/ },
  GE: { length: 22 },
  GI: { length: 23 },
  GL: { length: 18 },
  GR: { length: 27 },
  GT: { length: 28 },
  HN: { length: 28 },
  HR: { length: 21 },
  HU: { length: 28 },
  IE: { length: 22, bban: /^[A-Z]{4}\d{14}$/ },
  IL: { length: 23 },
  IQ: { length: 23 },
  IS: { length: 26 },
  IT: { length: 27, bban: /^[A-Z]\d{10}[A-Z0-9]{12}$/ },
  JO: { length: 30 },
  KW: { length: 30 },
  KZ: { length: 20 },
  LB: { length: 28 },
  LC: { length: 32 },
  LI: { length: 21 },
  LT: { length: 20 },
  LU: { length: 20, bban: /^\d{3}[A-Z0-9]{13}$/ },
  LV: { length: 21 },
  LY: { length: 25 },
  MC: { length: 27 },
  MD: { length: 24 },
  ME: { length: 22 },
  MK: { length: 19 },
  MN: { length: 20 },
  MR: { length: 27 },
  MT: { length: 31 },
  MU: { length: 30 },
  NI: { length: 28 },
  NL: { length: 18, bban: /^[A-Z]{4}\d{10}$/ },
  NO: { length: 15, bban: /^\d{11}$/ },
  OM: { length: 23 },
  PK: { length: 24 },
  PL: { length: 28, bban: /^\d{24}$/ },
  PS: { length: 29 },
  PT: { length: 25, bban: /^\d{21}$/ },
  QA: { length: 29 },
  RO: { length: 24 },
  RS: { length: 22 },
  RU: { length: 33 },
  SA: { length: 24 },
  SC: { length: 31 },
  SD: { length: 18 },
  SE: { length: 24, bban: /^\d{20}$/ },
  SI: { length: 19 },
  SK: { length: 24 },
  SM: { length: 27 },
  SO: { length: 23 },
  ST: { length: 25 },
  SV: { length: 28 },
  TL: { length: 23 },
  TN: { length: 24 },
  TR: { length: 26 },
  UA: { length: 29 },
  VA: { length: 22 },
  VG: { length: 24 },
  XK: { length: 20 },
  YE: { length: 30 },
};

/** Remove whitespace and convert to uppercase. */
export function normalizeIban(value) {
  return String(value || '').replace(/\s+/g, '').toUpperCase();
}

export function isSupportedIbanCountry(countryCode) {
  return Object.prototype.hasOwnProperty.call(IBAN_COUNTRY_SPECS, String(countryCode || '').toUpperCase());
}

export function formatIban(value) {
  const normalized = normalizeIban(value);
  if (!normalized) return '';
  return normalized.replace(/(.{4})/g, '$1 ').trim();
}

export function maskIban(value) {
  const normalized = normalizeIban(value);
  if (!normalized) return '—';
  if (normalized.length <= 4) return `••••${normalized}`;
  return `${'•'.repeat(Math.max(4, normalized.length - 4))}${normalized.slice(-4)}`;
}

function mod97(compact) {
  const rearranged = compact.slice(4) + compact.slice(0, 4);
  let remainder = 0;
  for (const char of rearranged) {
    const digits = char >= 'A' && char <= 'Z' ? String(char.charCodeAt(0) - 55) : char;
    for (const digit of digits) remainder = (remainder * 10 + Number(digit)) % 97;
  }
  return remainder;
}

/**
 * Validate an IBAN and return a detailed result.
 * @param {string} value
 * @returns {{ valid: boolean, normalized: string, formatted: string, countryCode: string|null, error: string|null }}
 */
export function validateIbanDetailed(value) {
  const normalized = normalizeIban(value);
  const fail = (error, countryCode = null) => ({ valid: false, normalized, formatted: formatIban(normalized), countryCode, error });

  if (!normalized) return fail('Enter an IBAN.');
  if (!/^[A-Z0-9]+$/.test(normalized)) return fail('Use only letters and numbers in the IBAN.');
  if (normalized.length < 4) return fail('The IBAN is too short.');

  const countryCode = normalized.slice(0, 2);
  if (!/^[A-Z]{2}$/.test(countryCode)) return fail('The IBAN must start with a two-letter country code.');
  const spec = IBAN_COUNTRY_SPECS[countryCode];
  if (!spec) return fail(`Country code ${countryCode} is not a recognised IBAN country.`, countryCode);
  if (!/^[0-9]{2}$/.test(normalized.slice(2, 4))) return fail('The IBAN check digits must be numbers.', countryCode);
  if (normalized.length !== spec.length) {
    return fail(`${countryCode} IBANs must be ${spec.length} characters long. You entered ${normalized.length}.`, countryCode);
  }

  const bban = normalized.slice(4);
  if (!/^[A-Z0-9]+$/.test(bban)) return fail('The IBAN contains invalid characters.', countryCode);
  if (spec.bban && !spec.bban.test(bban)) return fail(`The IBAN structure is not valid for ${countryCode}.`, countryCode);
  if (mod97(normalized) !== 1) return fail('The IBAN checksum is not valid. Check the IBAN and try again.', countryCode);

  return { valid: true, normalized, formatted: formatIban(normalized), countryCode, error: null };
}
