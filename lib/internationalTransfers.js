import directoryCountries from '@/data/bank-directory/countries.json';

export const INTERNATIONAL_DESTINATIONS = {
  US: { name: 'United States', currency: 'USD', accountLabel: 'Account number', accountPattern: /^[0-9]{6,17}$/, routingRequired: true, routingLabel: 'ABA routing number', routingPattern: /^[0-9]{9}$/, routingHint: '9 digits', routingTypeOptions: ['ACH', 'Wire'], iban: false, swiftRequired: true, bankAddressRequired: false },
  GB: { name: 'United Kingdom', currency: 'GBP', accountLabel: 'Account number', accountPattern: /^[0-9]{8}$/, routingRequired: true, routingLabel: 'Sort code', routingPattern: /^[0-9]{6}$/, routingHint: '6 digits, e.g. 123456', iban: true, ibanLength: 22, swiftRequired: true, bankAddressRequired: false },
  NG: { name: 'Nigeria', currency: 'NGN', accountLabel: 'Account number', accountPattern: /^[0-9]{10}$/, routingRequired: true, routingLabel: 'Bank code', routingPattern: /^[0-9]{3,6}$/, routingHint: 'Bank code', iban: false, swiftRequired: false, bankAddressRequired: false },
  CA: { name: 'Canada', currency: 'CAD', accountLabel: 'Account number', accountPattern: /^[0-9]{5,17}$/, routingRequired: true, routingLabel: 'Institution and transit numbers', routingPattern: null, routingHint: 'Institution: 3 digits; transit: 5 digits', routingFields: ['institutionNumber', 'transitNumber'], iban: false, swiftRequired: false, bankAddressRequired: false },
  FR: { name: 'France', currency: 'EUR', accountLabel: 'IBAN', accountPattern: /^FR[0-9]{2}[A-Z0-9]{11}[0-9]{11}[A-Z0-9]{2}$/i, routingRequired: false, routingLabel: 'Bank code', iban: true, ibanLength: 27, swiftRequired: true, bankAddressRequired: false },
  DE: { name: 'Germany', currency: 'EUR', accountLabel: 'IBAN', accountPattern: /^DE[0-9]{20}$/i, routingRequired: false, routingLabel: 'Bank code', iban: true, ibanLength: 22, swiftRequired: true, bankAddressRequired: false },
  IT: { name: 'Italy', currency: 'EUR', accountLabel: 'IBAN', accountPattern: /^IT[0-9]{2}[A-Z][0-9]{5}[0-9]{5}[A-Z0-9]{12}$/i, routingRequired: false, routingLabel: 'Bank code', iban: true, ibanLength: 27, swiftRequired: true, bankAddressRequired: false },
  JP: { name: 'Japan', currency: 'JPY', accountLabel: 'Account number', accountPattern: /^[0-9]{6,10}$/, routingRequired: true, routingLabel: 'Bank / branch code', routingPattern: /^[0-9]{7}$/, routingHint: '7 digits', iban: false, swiftRequired: true, bankAddressRequired: true },
  IN: { name: 'India', currency: 'INR', accountLabel: 'Account number', accountPattern: /^[A-Za-z0-9]{6,18}$/, routingRequired: true, routingLabel: 'IFSC code', routingPattern: /^[A-Z]{4}0[A-Z0-9]{6}$/, routingHint: '11-character IFSC', iban: false, swiftRequired: false, bankAddressRequired: true },
  BR: { name: 'Brazil', currency: 'BRL', accountLabel: 'Account number', accountPattern: /^[0-9A-Za-z-]{5,20}$/, routingRequired: true, routingLabel: 'Bank / branch code', routingPattern: /^[0-9]{3,8}$/, routingHint: 'Bank / branch code', iban: false, swiftRequired: true, bankAddressRequired: true },
};

Object.entries(directoryCountries).forEach(([code, name]) => {
  if (!INTERNATIONAL_DESTINATIONS[code]) {
    INTERNATIONAL_DESTINATIONS[code] = {
      name,
      currency: null,
      accountLabel: 'Account number or IBAN',
      accountPattern: /^[A-Za-z0-9][A-Za-z0-9 .-]{3,33}$/,
      routingRequired: false,
      routingLabel: 'Bank code',
      routingPattern: null,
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

export function validateIbanForCountry(iban, countryCode) {
  const config = INTERNATIONAL_DESTINATIONS[String(countryCode || '').toUpperCase()];
  if (!validateIban(iban)) return false;
  const compact = String(iban).replace(/\s/g, '').toUpperCase();
  return (!config?.ibanLength || compact.length === config.ibanLength)
    && (!countryCode || compact.startsWith(String(countryCode).toUpperCase()));
}

export function validateSwift(value) {
  return /^[A-Z]{4}[A-Z]{2}[A-Z0-9]{2}(?:[A-Z0-9]{3})?$/.test(String(value || '').trim().toUpperCase());
}

export function getRecipientRequirements(countryCode, transferType = 'international') {
  const code = String(countryCode || '').toUpperCase();
  const config = INTERNATIONAL_DESTINATIONS[code];
  if (!config) return null;
  const domesticExternal = transferType === 'external' && config.routingRequired;
  return {
    ...config,
    ibanRequired: Boolean(config.iban && !domesticExternal),
    swiftRequiredForTransfer: Boolean(config.swiftRequired && transferType === 'international'),
  };
}

export function validateRecipientBankDetails({
  countryCode,
  transferType = 'international',
  accountNumber,
  iban,
  bic,
  routingCode,
  routingType,
  institutionNumber,
  transitNumber,
}) {
  const requirements = getRecipientRequirements(countryCode, transferType);
  if (!requirements) return 'Unsupported destination country.';
  const cleanAccount = String(accountNumber || '').trim();
  const cleanIban = String(iban || '').trim();
  const cleanRouting = String(routingCode || '').replace(/\s/g, '');

  if (requirements.ibanRequired) {
    if (!validateIbanForCountry(cleanIban, countryCode)) {
      return `${requirements.name} requires a valid ${countryCode} IBAN with the correct length and checksum.`;
    }
  } else if (!cleanAccount && !cleanIban) {
    return `${requirements.accountLabel} is required.`;
  } else if (cleanAccount && !requirements.accountPattern.test(cleanAccount)) {
    return `Enter a valid ${requirements.accountLabel.toLowerCase()} for ${requirements.name}.`;
  }

  if (requirements.routingFields?.includes('institutionNumber')) {
    if (!/^\d{3}$/.test(String(institutionNumber || '').trim())) return 'Institution number must be 3 digits.';
    if (!/^\d{5}$/.test(String(transitNumber || '').trim())) return 'Transit number must be 5 digits.';
  } else if (requirements.routingRequired && !requirements.routingPattern?.test(cleanRouting)) {
    return `${requirements.routingLabel} must be valid (${requirements.routingHint || 'check the required format'}).`;
  }

  if (requirements.routingTypeOptions?.length && !requirements.routingTypeOptions.includes(routingType)) {
    return 'Select the recipient bank routing type.';
  }

  if (requirements.swiftRequiredForTransfer && !validateSwift(bic)) {
    return 'Enter a valid 8- or 11-character SWIFT/BIC.';
  }
  return null;
}
