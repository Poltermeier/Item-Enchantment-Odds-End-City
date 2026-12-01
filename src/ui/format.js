const number = new Intl.NumberFormat('en', {maximumSignificantDigits: 6});

export function figure(value) {
  return value !== 0 && (Math.abs(value) < 0.0001 || Math.abs(value) >= 1e9) ?
    value.toExponential(4) : number.format(value);
}

export const percent = p => `${figure(p * 100)}%`;
export const odds = p => p > 0 ? `1 in ${figure(1 / p)}` : 'No possible hit';
export const name = id => id.replaceAll('_', ' ').replace(/\b[a-z]/g, c => c.toUpperCase());
export const rank = level => ['', 'I', 'II', 'III', 'IV', 'V'][level] ?? String(level);
export const modes = {
  exact: {label: 'Exact Match', hint: 'Only these enchantments, at exactly the selected levels.'},
  'at-least': {label: 'At Least', hint: 'These exact levels are required. Additional compatible enchantments are allowed.'},
};
