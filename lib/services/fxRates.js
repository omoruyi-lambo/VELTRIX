import { isSupportedCurrency } from '@/lib/currencies';

export async function getConfiguredFxRate(fromCurrency, toCurrency) {
  const from = String(fromCurrency || '').toUpperCase();
  const to = String(toCurrency || '').toUpperCase();
  if (!isSupportedCurrency(from) || !isSupportedCurrency(to)) throw new Error('This currency is not currently supported.');
  if (from === to) return { rate: 1, feePercent: 0.5, provider: 'same_currency' };
  const endpoint = process.env.FX_RATE_API_URL;
  if (!endpoint) throw new Error(`Exchange rate unavailable for ${from} to ${to}. Please try again later.`);
  const url = new URL(endpoint);
  url.searchParams.set('base', from);
  url.searchParams.set('symbols', to);
  const response = await fetch(url, {
    headers: process.env.FX_RATE_API_KEY ? { Authorization: `Bearer ${process.env.FX_RATE_API_KEY}` } : {},
    cache: 'no-store',
  });
  if (!response.ok) throw new Error(`Exchange rate unavailable for ${from} to ${to}. Please try again later.`);
  const body = await response.json();
  const rate = Number(body?.rates?.[to] ?? body?.data?.rates?.[to] ?? body?.rate);
  if (!Number.isFinite(rate) || rate <= 0) throw new Error(`Exchange rate unavailable for ${from} to ${to}. Please try again later.`);
  return { rate, feePercent: Number(process.env.FX_FEE_PERCENT || 1.5), provider: process.env.FX_RATE_PROVIDER || 'configured_provider' };
}
