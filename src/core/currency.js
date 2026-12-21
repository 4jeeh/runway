export const SUPPORTED_CURRENCIES = Object.freeze({
  USD: {
    code: 'USD',
    symbol: '$',
    name: 'US Dollar',
    locale: 'en-US',
    decimals: 2,
    thousandSep: ',',
    decimalSep: '.',
    rateFromUSD: 1.0,
  },
  EUR: {
    code: 'EUR',
    symbol: '€',
    name: 'Euro',
    locale: 'de-DE',
    decimals: 2,
    thousandSep: '.',
    decimalSep: ',',
    rateFromUSD: 0.92,
  },
  IDR: {
    code: 'IDR',
    symbol: 'Rp',
    name: 'Indonesian Rupiah',
    locale: 'id-ID',
    decimals: 2,
    thousandSep: '.',
    decimalSep: ',',
    rateFromUSD: 15850.0,
  },
});

/**
 * Validate and retrieve currency configuration.
 * @param {string} currencyCode - ISO 4217 currency code ('USD' | 'EUR' | 'IDR')
 * @returns {object} Currency descriptor
 */
export function getCurrencyConfig(currencyCode = 'USD') {
  const normalized = String(currencyCode).trim().toUpperCase();
  const config = SUPPORTED_CURRENCIES[normalized];
  if (!Object.hasOwn(SUPPORTED_CURRENCIES, normalized)) {
    throw new Error('Pilih USD, EUR, atau IDR.');
  }
  return config;
}


export const MAX_AMOUNT = 10_000_000_000_000;

// Common denominator for the fixed 100, 92 and 1,585,000 minor units per USD.
// Keep amounts in this unit until the boundary of the report.
const unitsPerDollar = 36_455_000n;
function unitSize(code) {
  const rate = getCurrencyConfig(code).rateFromUSD;
  return unitsPerDollar / BigInt(Math.round(rate * 100));
}

export function cents(amount) {
  if (typeof amount !== 'number' || !Number.isFinite(amount) || amount < 0 || amount > MAX_AMOUNT) {
    throw new RangeError('Masukkan angka dari 0 hingga 10 triliun.');
  }
  if (amount < .005) return 0n;
  const [whole, fraction = ''] = String(amount).split('.');
  const digits = fraction.padEnd(3, '0');
  return BigInt(whole) * 100n + BigInt(digits.slice(0, 2)) + BigInt(digits[2] >= '5');
}

export function toUnits(amount, currency) {
  return cents(amount) * unitSize(currency);
}

export function fromUnits(units, currency, divisor = 1) {
  const size = unitSize(currency) * BigInt(divisor);
  const abs = units < 0n ? -units : units;
  const rounded = (abs + size / 2n) / size;
  if (rounded > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new RangeError('Proyeksi terlalu besar untuk mata uang ini. Kurangi nominal atau ganti mata uang.');
  }
  return Number(units < 0n ? -rounded : rounded) / 100;
}

export function scaleAmount(amount, percent) {
  return Number((cents(amount) * BigInt(percent) + 50n) / 100n) / 100;
}

export function convertCurrency(amount, fromCurrency, toCurrency) {
  return fromUnits(toUnits(amount, fromCurrency), toCurrency);
}

export function formatCurrency(amount, currencyCode = 'USD', options = {}) {
  if (!Number.isFinite(amount)) throw new TypeError('Nominal tidak valid.');
  const config = getCurrencyConfig(currencyCode);
  const decimals = options.decimals ?? config.decimals;
  const [whole, fraction] = Math.abs(amount).toFixed(decimals).split('.');
  const integer = whole.replace(/\B(?=(\d{3})+(?!\d))/g, config.thousandSep);
  const sign = amount < 0 ? '-' : options.showPlus && amount > 0 ? '+' : '';
  const symbol = options.hideSymbol ? '' : config.symbol;
  return sign + symbol + integer + (decimals ? config.decimalSep + fraction : '');
}

export function money(amount, currency, showPlus = false) {
  return formatCurrency(amount, currency, { showPlus, decimals: Number.isInteger(amount) ? 0 : 2 });
}

export const rateNote = 'Kurs tetap untuk simulasi. 1 USD = 0,92 EUR = 15.850 IDR.';
