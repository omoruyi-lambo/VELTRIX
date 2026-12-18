import directoryCountries from '@/data/bank-directory/countries.json';

export const INTERNATIONAL_DESTINATIONS = {
  US: { name: 'United States', currency: 'USD', accountLabel: 'Account number', accountPattern: /^[0-9]{6,17}$/, routingRequired: true, routingLabel: 'ABA routing number', iban: false, swiftRequired: true, bankAddressRequired: false },
  GB: { name: 'United Kingdom', currency: 'GBP', accountLabel: 'Account number', accountPattern: /^[0-9]{8}$/, routingRequired: true, routingLabel: 'Sort code', iban: true, swiftRequired: true, bankAddressRequired: false },
  NG: { name: 'Nigeria', currency: 'NGN', accountLabel: 'Account number', accountPattern: /^[0-9]{10}$/, routingRequired: true, routingLabel: 'Bank code', iban: false, swiftRequired: false, bankAddressRequired: false },
  FR: { name: 'France', currency: 'EUR', accountLabel: 'IBAN', accountPattern: /^FR[0-9]{2}[A-Z0-9]{11}[0-9]{11}[A-Z0-9]{2}$/i, routingRequired: false, iban: true, swiftRequired: true, bankAddressRequired: false },
  DE: { name: 'Germany', currency: 'EUR', accountLabel: 'IBAN', accountPattern: /^DE[0-9]{20}$/i, routingRequired: false, iban: true, swiftRequired: true, bankAddressRequired: false },
  IT: { name: 'Italy', currency: 'EUR', accountLabel: 'IBAN', accountPattern: /^IT[0-9]{2}[A-Z][0-9]{5}[0-9]{5}[A-Z0-9]{12}$/i, routingRequired: false, iban: true, swiftRequired: true, bankAddressRequired: false },
  JP: { name: 'Japan', currency: 'JPY', accountLabel: 'Account number', accountPattern: /^[0-9]{6,10}$/, routingRequired: true, routingLabel: 'Bank / branch code', iban: false, swiftRequired: true, bankAddressRequired: true },
  IN: { name: 'India', currency: 'INR', accountLabel: 'Account number', accountPattern: /^[A-Za-z0-9]{6,18}$/, routingRequired: true, routingLabel: 'IFSC code', iban: false, swiftRequired: false, bankAddressRequired: true },
  BR: { name: 'Brazil', currency: 'BRL', accountLabel: 'Account number', accountPattern: /^[0-9A-Za-z-]{5,20}$/, routingRequired: true, routingLabel: 'Bank / branch code', iban: false, swiftRequired: true, bankAddressRequired: true },
};

// The local directory covers 232 countries. Known routes retain their precise
// validation rules above; other directory countries use safe generic fields and
// remain subject to the supported-currency and beneficiary validation rules.
Object.entries(directoryCountries).forEach(([code, name]) => {
  if (!INTERNATIONAL_DESTINATIONS[code]) {
    INTERNATIONAL_DESTINATIONS[code] = {
      name,
      currency: null,
      accountLabel: 'Account number or IBAN',
      accountPattern: /^[A-Za-z0-9][A-Za-z0-9 .-]{3,33}$/,
      routingRequired: false,
      routingLabel: 'Bank code',
      iban: false,
      swiftRequired: false,
      bankAddressRequired: false,
    };
  }
});

export function maskAccountIdentifier(value) {
  if (!value) return '—';
  const clean = String(value).replace(/\s/g, '');
  if (clean.length <= 4) return `••••${clean}`;
  return `${'•'.repeat(Math.max(4, clean.length - 4))}${clean.slice(-4)}`;
}

export function validateIban(iban) {
  if (!iban) return false;
  const compact = String(iban).replace(/\s/g, '').toUpperCase();
  if (!/^[A-Z]{2}[0-9]{2}[A-Z0-9]{11,30}$/.test(compact)) return false;
  const rearranged = compact.slice(4) + compact.slice(0, 4);
  const numeric = rearranged.replace(/[A-Z]/g, char => String(char.charCodeAt(0) - 55));
  let remainder = 0;
  for (const digit of numeric) remainder = (remainder * 10 + Number(digit)) % 97;
  return remainder === 1;
}

export function validateSwift(value) {
  return /^[A-Z]{4}[A-Z]{2}[A-Z0-9]{2}(?:[A-Z0-9]{3})?$/.test(String(value || '').trim().toUpperCase());
}
