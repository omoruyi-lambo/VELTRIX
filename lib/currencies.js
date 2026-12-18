export const SUPPORTED_CURRENCIES = ['GBP', 'USD', 'EUR', 'NGN'];

export const CURRENCY_CONFIG = {
  GBP: { code: 'GBP', name: 'British pound', symbol: '£', decimalPlaces: 2 },
  USD: { code: 'USD', name: 'US dollar', symbol: '$', decimalPlaces: 2 },
  EUR: { code: 'EUR', name: 'Euro', symbol: '€', decimalPlaces: 2 },
  NGN: { code: 'NGN', name: 'Nigerian naira', symbol: '₦', decimalPlaces: 2 },
};

export function isSupportedCurrency(value) {
  return SUPPORTED_CURRENCIES.includes(String(value || '').toUpperCase());
}

export function decimalPlaces(currency) {
  return CURRENCY_CONFIG[currency]?.decimalPlaces ?? 2;
}

export function minorToDisplay(minor, currency) {
  return Number(minor) / (10 ** decimalPlaces(currency));
}

export function formatMinor(minor, currency) {
  const code = String(currency || '').toUpperCase();
  const config = CURRENCY_CONFIG[code];
  if (minor === null || minor === undefined || !config) return '—';
  return `${config.symbol}${minorToDisplay(minor, code).toLocaleString('en-GB', {
    minimumFractionDigits: config.decimalPlaces,
    maximumFractionDigits: config.decimalPlaces,
  })}`;
}
