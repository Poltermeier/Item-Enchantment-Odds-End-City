const cache = new Map();

// CDF of U + V, for independent continuous U,V uniform on [0,1).
function triangularCdf(x) {
  if (x <= 0) return 0;
  if (x >= 2) return 1;
  return x <= 1 ? x * x / 2 : 1 - (2 - x) ** 2 / 2;
}

export function modifiedLevels(original, enchantability) {
  const key = `${original}/${enchantability}`;
  if (cache.has(key)) return cache.get(key);
  const probabilities = new Map();
  const width = Math.floor(enchantability / 4) + 1;
  let errorBound = 0;
  for (let bonus = 0; bonus <= 2 * (width - 1); bonus++) {
    const base = original + 1 + bonus;
    const bonusMass = (width - Math.abs(width - 1 - bonus)) / width ** 2;
    const cdf = x => triangularCdf(1 + (x / base - 1) / 0.15);
    const low = Math.max(1, Math.round(base * 0.85));
    const high = Math.round(base * 1.15);
    for (let level = low; level <= high; level++) {
      const upper = cdf(level + 0.5);
      const lower = level === 1 ? 0 : cdf(level - 0.5);
      const mass = bonusMass * (upper - lower);
      if (mass > 0) probabilities.set(level, (probabilities.get(level) ?? 0) + mass);
    }
    // A conservative absolute error envelope in level units for the float
    // and grid coupling, scaled by the pre-perturbation level.
    const delta = base * 2 ** -21;
    for (let level = Math.max(1, low - 1); level <= high; level++) {
      const boundary = level + 0.5;
      errorBound += bonusMass * (cdf(boundary + delta) - cdf(boundary - delta));
    }
  }
  const distribution = {probabilities, errorBound};
  if (cache.size >= 256) cache.clear();
  cache.set(key, distribution);
  return distribution;
}
