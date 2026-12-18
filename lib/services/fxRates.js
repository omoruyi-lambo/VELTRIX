import { isSupportedCurrency, SUPPORTED_CURRENCIES } from '@/lib/currencies';

const FRANKFURTER_BASE_URL = 'https://api.frankfurter.dev/v2';
const DEFAULT_CACHE_TTL_MS = 15 * 60 * 1000;
const DEFAULT_MAX_STALENESS_HOURS = 72;
const rateCache = globalThis.__soreloFxRateCache || new Map();
globalThis.__soreloFxRateCache = rateCache;

function normalizeCurrency(value) { return String(value || '').trim().toUpperCase(); }
function cacheTtlMs() {
  const minutes = Number(process.env.FX_CACHE_MINUTES || 15);
  return Number.isFinite(minutes) && minutes > 0 ? minutes * 60 * 1000 : DEFAULT_CACHE_TTL_MS;
}
function maxStalenessMs() {
  const hours = Number(process.env.FX_MAX_STALENESS_HOURS || DEFAULT_MAX_STALENESS_HOURS);
  return (Number.isFinite(hours) && hours > 0 ? hours : DEFAULT_MAX_STALENESS_HOURS) * 60 * 60 * 1000;
}
function unavailable(message = 'Exchange rates are temporarily unavailable. Please try again later.') {
  const error = new Error(message); error.code = 'FX_UNAVAILABLE'; return error;
}
function validatePair(from, to) {
  if (!isSupportedCurrency(from) || !isSupportedCurrency(to)) {
    const error = new Error('This currency pair is not currently supported.'); error.code = 'FX_UNSUPPORTED'; throw error;
  }
}
async function fetchJson(url) {
  let lastError;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetch(url, { signal: controller.signal, cache: 'no-store' });
      const body = await response.json().catch(() => null);
      if (response.ok) return body;
      if (response.status >= 400 && response.status < 500 && response.status !== 429) throw unavailable('Frankfurter does not publish this currency pair.');
      throw unavailable();
    } catch (error) {
      lastError = error.name === 'AbortError' ? unavailable() : error;
      if (attempt === 0) await new Promise(resolve => setTimeout(resolve, 150));
    } finally { clearTimeout(timeout); }
  }
  throw lastError || unavailable();
}
function assertFresh(publicationDate) {
  const publishedAt = publicationDate ? new Date(`${publicationDate}T23:59:59.999Z`) : null;
  if (!publishedAt || Number.isNaN(publishedAt.getTime())) throw unavailable('Frankfurter returned no publication date.');
  if (Date.now() - publishedAt.getTime() > maxStalenessMs()) {
    const error = unavailable('The latest reference rate is stale. Please try again later.'); error.code = 'FX_STALE'; throw error;
  }
  return publishedAt.toISOString();
}

export async function getFrankfurterRate(fromCurrency, toCurrency) {
  const from = normalizeCurrency(fromCurrency); const to = normalizeCurrency(toCurrency); validatePair(from, to);
  const key = `${from}:${to}`; const cached = rateCache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.value;
  if (from === to) {
    const value = { rate: 1, provider: 'Frankfurter reference (same currency)', publicationDate: null, publishedAt: null, retrievedAt: new Date().toISOString(), status: 'not_applicable' };
    rateCache.set(key, { value, expiresAt: Date.now() + cacheTtlMs() }); return value;
  }
  const body = await fetchJson(`${FRANKFURTER_BASE_URL}/rate/${from.toLowerCase()}/${to.toLowerCase()}`);
  const rate = Number(body?.rate);
  if (!body || body.base !== from || body.quote !== to || !Number.isFinite(rate) || rate <= 0) throw unavailable('Frankfurter returned an invalid exchange rate.');
  const publishedAt = assertFresh(body.date);
  const value = { rate, provider: 'Frankfurter', publicationDate: body.date, publishedAt, retrievedAt: new Date().toISOString(), status: 'current' };
  rateCache.set(key, { value, expiresAt: Date.now() + cacheTtlMs() }); return value;
}

export async function getConfiguredFxRate(fromCurrency, toCurrency) {
  const quote = await getFrankfurterRate(fromCurrency, toCurrency);
  return { ...quote, feePercent: Number(process.env.FX_FEE_PERCENT || 1.5) };
}

export async function getFxHealth() {
  const pairs = SUPPORTED_CURRENCIES.flatMap(from => SUPPORTED_CURRENCIES.filter(to => to !== from).map(to => ({ from, to })));
  const rates = await Promise.all(pairs.map(async pair => {
    try { return { ...pair, ...(await getFrankfurterRate(pair.from, pair.to)), ok: true }; }
    catch (error) { return { ...pair, ok: false, status: error.code === 'FX_STALE' ? 'stale' : 'unavailable', error: error.message }; }
  }));
  return { provider: 'Frankfurter', checkedAt: new Date().toISOString(), cacheMinutes: Number(process.env.FX_CACHE_MINUTES || 15), maxStalenessHours: Number(process.env.FX_MAX_STALENESS_HOURS || 72), supportedCurrencies: SUPPORTED_CURRENCIES, rates, healthy: rates.every(rate => rate.ok) };
}
