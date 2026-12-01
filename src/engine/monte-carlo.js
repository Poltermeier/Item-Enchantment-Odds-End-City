import {entryFunctions} from './loot-engine.js';

// Validation sampler. It uses neither the analytical level distribution nor the DP.
function randomSource(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let x = Math.imul(state ^ (state >>> 15), state | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 2 ** 32;
  };
}

export function sampleModified(original, enchantability, random) {
  const width = Math.trunc(enchantability / 4) + 1;
  const base = original + 1 + Math.floor(random() * width) + Math.floor(random() * width);
  const float = () => Math.floor(random() * 2 ** 24) / 2 ** 24;
  const f = Math.fround;
  const shift = f(f(f(float() + float()) - 1) * f(0.15));
  return Math.max(1, Math.floor(f(base + f(base * shift)) + 0.5));
}

export function simulate(data, query, {trials = 100000, seed = 12108} = {}) {
  if (!Number.isSafeInteger(trials) || trials < 1 || !Number.isSafeInteger(seed)) {
    throw new Error('Provide a positive trial count and an integer seed.');
  }
  const {item, target, mode} = query;
  const id = name => name.replace(/^minecraft:/, '');
  const rule = data.items[item];
  const random = randomSource(seed);
  const number = provider => typeof provider === 'number' ? provider :
    provider.min + Math.floor(random() * (provider.max - provider.min + 1));
  function pick(list, weight) {
    let point = Math.floor(random() * list.reduce((sum, candidate) => sum + weight(candidate), 0));
    return list.find(candidate => (point -= weight(candidate)) < 0);
  }
  const cache = new Map();
  function drawEnchantments(fn) {
    let level = sampleModified(number(fn.levels), rule.enchantability, random);
    const tag = id(fn.options.slice(1));
    const key = `${tag}/${level}`;
    if (!cache.has(key)) {
      const eligible = [];
      for (const id of data.tags.enchantment[tag]) {
        const d = data.enchantments[id];
        if (!d.primary.includes(item)) continue;
        for (let rank = d.maxLevel; rank > 0; rank--) {
          const minimum = d.minCost.base + (rank - 1) * d.minCost.per_level_above_first;
          const maximum = d.maxCost.base + (rank - 1) * d.maxCost.per_level_above_first;
          if (minimum <= level && level <= maximum) {
            eligible.push({id, rank, weight: d.weight});
            break;
          }
        }
      }
      cache.set(key, eligible);
    }
    let candidates = cache.get(key);
    if (!candidates.length) return [];
    const chosen = [pick(candidates, entry => entry.weight)];
    while (Math.floor(random() * 50) <= level) {
      const last = chosen.at(-1).id;
      candidates = candidates.filter(({id}) => id !== last &&
        !data.enchantments[last].excludes.includes(id) && !data.enchantments[id].excludes.includes(last));
      if (!candidates.length) break;
      chosen.push(pick(candidates, entry => entry.weight));
      level = Math.trunc(level / 2);
    }
    return chosen;
  }
  let chestHits = 0;
  let itemDraws = 0;
  let enchantedHits = 0;
  let shipHits = 0;
  for (let trial = 0; trial < trials; trial++) {
    let shipHit = false;
    for (let chest = 0; chest < data.metadata.shipChests; chest++) {
      let chestHit = false;
      for (const pool of data.loot.pools) {
        const rolls = number(pool.rolls);
        for (let i = 0; i < rolls; i++) {
          const entry = pick(pool.entries, e => e.weight ?? 1);
          if (!entry.name || id(entry.name) !== item) continue;
          const fn = entryFunctions(entry).find(f => f.function === 'minecraft:enchant_with_levels');
          if (!chest) itemDraws++;
          const chosen = fn ? drawEnchantments(fn) : [];
          const hit = (mode !== 'exact' || chosen.length === target.length) &&
            target.every(([id, rank]) => chosen.some(e => e.id === id && e.rank === rank));
          if (!chest && hit) enchantedHits++;
          chestHit ||= hit;
        }
      }
      if (!chest && chestHit) chestHits++;
      shipHit ||= chestHit;
    }
    if (shipHit) shipHits++;
  }
  return {seed, trials, conditional: wilson(enchantedHits, itemDraws),
    chest: wilson(chestHits, trials), ship: wilson(shipHits, trials)};
}

export function wilson(hits, trials, z = 1.959963984540054) {
  if (!trials) return {hits, trials, estimate: null, interval: [0, 1]};
  const estimate = hits / trials;
  const shift = z * z / trials;
  const center = (estimate + shift / 2) / (1 + shift);
  const radius = z * Math.sqrt(estimate * (1 - estimate) / trials + shift / (4 * trials)) / (1 + shift);
  return {hits, trials, estimate, interval: [hits ? Math.max(0, center - radius) : 0,
    hits < trials ? Math.min(1, center + radius) : 1]};
}
