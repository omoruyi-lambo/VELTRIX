export const DEFAULT_CURRENCY = 'EUR';
export const SUPPORTED_CURRENCIES = ['EUR', 'GBP', 'USD', 'NGN', 'CAD', 'AUD', 'CHF', 'SGD', 'JPY', 'INR', 'BRL'];

export const CURRENCY_CONFIG = {
  EUR: { code: 'EUR', name: 'Euro', symbol: '€', decimalPlaces: 2 },
  GBP: { code: 'GBP', name: 'British pound', symbol: '£', decimalPlaces: 2 },
  USD: { code: 'USD', name: 'US dollar', symbol: '$', decimalPlaces: 2 },
  NGN: { code: 'NGN', name: 'Nigerian naira', symbol: '₦', decimalPlaces: 2 },
  CAD: { code: 'CAD', name: 'Canadian dollar', symbol: 'CA$', decimalPlaces: 2 },
  AUD: { code: 'AUD', name: 'Australian dollar', symbol: 'A$', decimalPlaces: 2 },
  CHF: { code: 'CHF', name: 'Swiss franc', symbol: 'CHF', decimalPlaces: 2 },
  SGD: { code: 'SGD', name: 'Singapore dollar', symbol: 'S$', decimalPlaces: 2 },
  JPY: { code: 'JPY', name: 'Japanese yen', symbol: '¥', decimalPlaces: 0 },
  INR: { code: 'INR', name: 'Indian rupee', symbol: '₹', decimalPlaces: 2 },
  BRL: { code: 'BRL', name: 'Brazilian real', symbol: 'R$', decimalPlaces: 2 },
};

export function isSupportedCurrency(value) {
  return SUPPORTED_CURRENCIES.includes(String(value || '').toUpperCase());
}

export function decimalPlaces(currency) {
  return CURRENCY_CONFIG[String(currency || '').toUpperCase()]?.decimalPlaces ?? 2;
}

export function minorToDisplay(minor, currency) {
  return Number(minor) / (10 ** decimalPlaces(currency));
}

export function formatMinor(minor, currency) {
  const code = String(currency || '').toUpperCase();
  const config = CURRENCY_CONFIG[code];
  if (minor === null || minor === undefined || !config) return '—';
  return new Intl.NumberFormat('en-GB', {
    style: 'currency', currency: code,
    minimumFractionDigits: config.decimalPlaces,
    maximumFractionDigits: config.decimalPlaces,
  }).format(minorToDisplay(minor, code));
}

export function sortAccountsByCurrency(accounts = []) {
  return [...accounts].sort((a, b) => (a.currency_code === DEFAULT_CURRENCY ? 0 : 1) - (b.currency_code === DEFAULT_CURRENCY ? 0 : 1));
}
