/**
 * SORELO — Saved beneficiary directory helpers.
 * Server-side helpers and shared labels. No browser secrets.
 *
 * The central directory is admin-managed. Only records that are active AND
 * verification_status = 'verified' can be used for a transfer.
 */
import { normalizeIban, validateIbanDetailed, maskIban } from '@/lib/iban';
import { isSupportedCurrency } from '@/lib/currencies';

export const VERIFICATION_STATUSES = ['awaiting_verification', 'verified'];

export function beneficiaryStatusLabel(row) {
  if (!row) return 'Inactive';
  if (!row.is_active) return 'Inactive';
  return row.verification_status === 'verified' ? 'Verified' : 'Awaiting verification';
}

export function isValidBic(value) {
  const clean = String(value || '').trim().toUpperCase().replace(/\s+/g, '');
  return /^[A-Z]{4}[A-Z]{2}[A-Z0-9]{2}(?:[A-Z0-9]{3})?$/.test(clean);
}

function cleanText(value, max = 200) {
  const text = String(value ?? '').trim();
  return text ? text.slice(0, max) : '';
}

/**
 * Normalize and validate an admin beneficiary payload.
 * Accepts snake_case (database) or camelCase (UI) keys.
 */
export function validateBeneficiaryPayload(body = {}, { existing = null } = {}) {
  const pick = (...keys) => {
    for (const key of keys) {
      if (body[key] !== undefined) return body[key];
    }
    return existing ? (existing[keys[0]] ?? undefined) : undefined;
  };

  const beneficiaryName = cleanText(pick('beneficiary_name', 'beneficiaryName'), 160);
  const bankName = cleanText(pick('bank_name', 'bankName'), 160);
  const rawIban = String(pick('iban') ?? '').trim();
  const bicSwift = String(pick('bic_swift', 'bicSwift', 'bic') ?? '').trim().toUpperCase().replace(/\s+/g, '');
  const bankAddress = cleanText(pick('bank_address', 'bankAddress'), 240);
  const city = cleanText(pick('city'), 120);
  const postalCode = cleanText(pick('postal_code', 'postalCode'), 32);
  const country = cleanText(pick('country'), 120);
  const countryCode = cleanText(pick('country_code', 'countryCode'), 2).toUpperCase();
  const currency = cleanText(pick('currency', 'currency_code', 'currencyCode'), 3).toUpperCase();
  const requestedStatus = String(pick('verification_status', 'verificationStatus') ?? 'awaiting_verification').trim();
  const verificationStatus = requestedStatus === 'verified' ? 'verified' : 'awaiting_verification';
  const verificationSource = cleanText(pick('verification_source', 'verificationSource'), 160) || null;
  const rawActive = pick('is_active', 'isActive');
  const isActive = rawActive === undefined ? true : rawActive !== false && rawActive !== 'false';

  if (!beneficiaryName) return { error: 'Beneficiary name is required.' };
  if (!bankName) return { error: 'Bank name is required.' };
  if (!rawIban) return { error: 'IBAN is required.' };

  const ibanCheck = validateIbanDetailed(rawIban);
  if (!ibanCheck.valid) return { error: ibanCheck.error };

  if (!bicSwift) return { error: 'BIC / SWIFT is required.' };
  if (!isValidBic(bicSwift)) return { error: 'Enter a valid 8- or 11-character BIC / SWIFT.' };

  if (!country) return { error: 'Country is required.' };
  if (!/^[A-Z]{2}$/.test(countryCode)) return { error: 'Country code must be a two-letter ISO code, e.g. BE.' };
  if (countryCode !== ibanCheck.countryCode) {
    return { error: `The IBAN country (${ibanCheck.countryCode}) does not match the country code (${countryCode}).` };
  }
  if (!currency) return { error: 'Currency is required.' };
  if (!isSupportedCurrency(currency)) return { error: `Currency ${currency} is not currently supported.` };
  if (beneficiaryName.length > 160 || bankName.length > 160) return { error: 'Name fields are too long.' };

  return {
    record: {
      beneficiary_name: beneficiaryName,
      bank_name: bankName,
      iban: ibanCheck.normalized,
      iban_normalized: ibanCheck.normalized,
      bic_swift: bicSwift,
      bank_address: bankAddress || null,
      city: city || null,
      postal_code: postalCode || null,
      country,
      country_code: countryCode,
      currency,
      verification_status: verificationStatus,
      verification_source: verificationStatus === 'verified'
        ? (verificationSource || existing?.verification_source || 'administrator_confirmation')
        : (verificationSource || null),
      verified_at: verificationStatus === 'verified'
        ? (existing?.verification_status === 'verified' && existing?.verified_at ? existing.verified_at : new Date().toISOString())
        : null,
      is_active: isActive,
    },
  };
}

export function isUsableBeneficiary(row) {
  return Boolean(row && row.is_active && row.verification_status === 'verified');
}

export function toPublicBeneficiary(row) {
  return {
    id: row.id,
    beneficiaryName: row.beneficiary_name,
    bankName: row.bank_name,
    iban: row.iban_normalized,
    ibanFormatted: row.iban_normalized,
    bicSwift: row.bic_swift,
    bankAddress: row.bank_address,
    city: row.city,
    postalCode: row.postal_code,
    country: row.country,
    countryCode: row.country_code,
    currency: row.currency,
    verificationStatus: 'verified',
    verifiedAt: row.verified_at,
  };
}

export async function findDirectoryBeneficiaryByIban(supabase, iban) {
  const normalized = normalizeIban(iban);
  if (!normalized) return null;
  const { data, error } = await supabase
    .from('beneficiary_directory')
    .select('*')
    .eq('iban_normalized', normalized)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data || null;
}

/**
 * Build an immutable snapshot of the beneficiary details used for a transfer.
 * Stored on sim_transfers so later directory edits do not change receipts.
 */
export function buildBeneficiarySnapshot(record, { source = 'verified_directory' } = {}) {
  const get = (snake, camel) => record?.[snake] ?? record?.[camel] ?? null;
  return {
    beneficiary_name: get('beneficiary_name', 'beneficiaryName'),
    bank_name: get('bank_name', 'bankName'),
    iban: normalizeIban(get('iban') || ''),
    bic_swift: get('bic_swift', 'bicSwift') || null,
    account_number: get('account_number', 'accountNumber') || null,
    bank_address: get('bank_address', 'bankAddress') || null,
    city: get('city') || null,
    postal_code: get('postal_code', 'postalCode') || null,
    country: get('country') || null,
    country_code: (get('country_code', 'countryCode') || '').toUpperCase() || null,
    currency: (get('currency') || '').toUpperCase() || null,
    verification_status: source === 'verified_directory' ? 'verified' : 'unverified_manual',
    source,
    directory_beneficiary_id: source === 'verified_directory' ? (record?.id || null) : null,
    captured_at: new Date().toISOString(),
  };
}

export function maskBeneficiaryIban(value) {
  return maskIban(value);
}
