import { getCurrencyConfig, MAX_AMOUNT } from '../core/currency.js';

export function parseInput(raw, currency) {
  const { decimalSep, thousandSep } = getCurrencyConfig(currency);
  const value = raw.trim();
  const [whole, fraction = ''] = value.split(decimalSep);
  const groups = whole.split(thousandSep);
  if (value.split(decimalSep).length > 2 || !/^\d+$/.test(groups[0]) ||
      (groups.length > 1 && groups[0].length > 3) ||
      groups.slice(1).some(group => !/^\d{3}$/.test(group)) || !/^\d{0,2}$/.test(fraction)) {
    throw new Error('Masukkan nominal positif atau nol, misalnya 1200' + decimalSep + '50.');
  }
  const amount = Number(groups.join('') + '.' + fraction);
  if (amount > MAX_AMOUNT) throw new Error('Nilai maksimal 10 triliun.');
  return amount;
}
