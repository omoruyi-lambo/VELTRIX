const DEFAULT_CACHE_TTL_MS = 30 * 60 * 1000;
const DEFAULT_TIMEOUT_MS = 8000;

function cacheStore() {
  if (!globalThis.__soreloBankDirectoryCache) globalThis.__soreloBankDirectoryCache = new Map();
  return globalThis.__soreloBankDirectoryCache;
}

function clean(value) {
  return typeof value === 'string' ? value.trim() : value == null ? '' : String(value).trim();
}

function countryCode(value) {
  return clean(value).toUpperCase().slice(0, 2);
}

function arrayFrom(body) {
  if (Array.isArray(body)) return body;
  for (const key of ['banks', 'data', 'results', 'items']) {
    if (Array.isArray(body?.[key])) return body[key];
  }
  return [];
}

function normalizeBank(raw, requestedCountry, provider) {
  if (!raw || typeof raw !== 'object') return null;
  const name = clean(raw.name || raw.bankName || raw.officialName || raw.institutionName);
  const id = clean(raw.id || raw.bankId || raw.institutionId || raw.uuid || raw.code);
  const country = countryCode(raw.countryCode || raw.country || raw.isoCountryCode || requestedCountry);
  if (!name || !id || country !== requestedCountry) return null;
  const methods = raw.supportedTransferMethods || raw.transferMethods || raw.paymentMethods;
  return {
    id,
    name,
    countryCode: country,
    bankCode: clean(raw.bankCode || raw.code || raw.routingCode || raw.sortCode || raw.branchCode) || null,
    swiftBic: clean(raw.swiftBic || raw.bic || raw.swift) || null,
    logoUrl: clean(raw.logoUrl || raw.logo || raw.logo_url) || null,
    branchName: clean(raw.branchName || raw.branch || raw.branch_name) || null,
    branchAddress: clean(raw.branchAddress || raw.address || raw.addressLine) || null,
    supportedTransferMethods: Array.isArray(methods) ? methods.map(clean).filter(Boolean) : [],
    provider,
  };
}

function providerConfig() {
  const url = clean(process.env.BANK_DIRECTORY_API_URL);
  return {
    url,
    key: clean(process.env.BANK_DIRECTORY_API_KEY),
    provider: clean(process.env.BANK_DIRECTORY_PROVIDER) || 'configured-bank-directory',
    ttlMs: Math.max(60_000, Number(process.env.BANK_DIRECTORY_CACHE_MINUTES || 30) * 60_000),
  };
}

async function fetchWithTimeout(url, options = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);
  try {
    return await fetch(url, { ...options, signal: controller.signal, cache: 'no-store' });
  } finally {
    clearTimeout(timeout);
  }
}

export async function listBanks(country) {
  const requestedCountry = countryCode(country);
  if (!/^[A-Z]{2}$/.test(requestedCountry)) return { banks: [], available: false, error: 'A valid ISO country code is required.' };
  const config = providerConfig();
  if (!config.url) return { banks: [], available: false, provider: null, message: 'No verified bank directory is configured for this country.' };

  const key = `${config.url}|${requestedCountry}`;
  const cached = cacheStore().get(key);
  if (cached && cached.expiresAt > Date.now()) return { ...cached.value, cached: true };

  const url = new URL(config.url);
  url.searchParams.set('country', requestedCountry);
  const headers = { Accept: 'application/json' };
  if (config.key) headers.Authorization = `Bearer ${config.key}`;
  let response;
  let lastError;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      response = await fetchWithTimeout(url, { headers });
      if (response.ok) break;
      lastError = new Error(`Bank directory returned HTTP ${response.status}.`);
    } catch (error) {
      lastError = error;
    }
  }
  if (!response?.ok) {
    console.error('[SORELO] Bank directory unavailable:', lastError?.message || 'unknown error');
    return { banks: [], available: false, provider: config.provider, error: 'The verified bank directory is temporarily unavailable.' };
  }
  const body = await response.json().catch(() => null);
  const banks = arrayFrom(body).map(item => normalizeBank(item, requestedCountry, config.provider)).filter(Boolean);
  const value = { banks, available: true, provider: config.provider, retrievedAt: new Date().toISOString() };
  cacheStore().set(key, { value, expiresAt: Date.now() + config.ttlMs });
  return value;
}

export async function getBankById(country, id) {
  const result = await listBanks(country);
  if (!result.available) return { ...result, bank: null };
  return { ...result, bank: result.banks.find(bank => bank.id === clean(id)) || null };
}
