import { readFile } from 'node:fs/promises';
import path from 'node:path';

const DEFAULT_CACHE_TTL_MS = 30 * 60 * 1000;
const DIRECTORY_PATH = path.join(process.cwd(), 'data', 'bank-directory');

function cacheStore() {
  if (!globalThis.__soreloLocalBankDirectoryCache) globalThis.__soreloLocalBankDirectoryCache = new Map();
  return globalThis.__soreloLocalBankDirectoryCache;
}

function clean(value) {
  return typeof value === 'string' ? value.trim() : value == null ? '' : String(value).trim();
}

function countryCode(value) {
  return clean(value).toUpperCase().slice(0, 2);
}

function normalizedRecord(record) {
  return {
    id: clean(record.id || record.swiftBic),
    name: clean(record.name),
    countryCode: countryCode(record.countryCode),
    bankCode: null,
    swiftBic: clean(record.swiftBic) || null,
    logoUrl: null,
    branchName: clean(record.branchName) || null,
    branchAddress: clean(record.city) || null,
    supportedTransferMethods: [],
    provider: 'listbase-swift-bic-v2026.08',
  };
}

async function readCountry(country) {
  const raw = await readFile(path.join(DIRECTORY_PATH, `${country}.json`), 'utf8');
  const parsed = JSON.parse(raw);
  if (!Array.isArray(parsed)) throw new Error(`Invalid local bank directory for ${country}.`);
  return parsed.map(normalizedRecord).filter(bank => bank.id && bank.name && bank.countryCode === country);
}

export async function listBanks(country, { search = '', limit = 50 } = {}) {
  const requestedCountry = countryCode(country);
  if (!/^[A-Z]{2}$/.test(requestedCountry)) return { banks: [], available: false, error: 'A valid ISO country code is required.' };
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 50));
  let cached = cacheStore().get(requestedCountry);
  try {
    if (!cached || cached.expiresAt <= Date.now()) {
      cached = { banks: await readCountry(requestedCountry), expiresAt: Date.now() + DEFAULT_CACHE_TTL_MS };
      cacheStore().set(requestedCountry, cached);
    }
  } catch (error) {
    console.error('[SORELO] Local bank directory read failed:', error.message);
    return { banks: [], available: false, error: 'The local bank directory is unavailable for this country.' };
  }

  const needle = clean(search).toLowerCase();
  const matching = needle
    ? cached.banks.filter(bank => [bank.name, bank.swiftBic, bank.branchName, bank.branchAddress].some(value => value?.toLowerCase().includes(needle)))
    : cached.banks;
  return {
    banks: matching.slice(0, safeLimit),
    total: matching.length,
    hasMore: matching.length > safeLimit,
    available: true,
    provider: 'listbase-swift-bic-v2026.08',
    source: 'local_mit_dataset',
    cached: true,
  };
}

export async function getBankById(country, id) {
  const result = await listBanks(country, { search: id, limit: 100 });
  return { ...result, bank: result.banks.find(bank => bank.id === clean(id)) || null };
}
