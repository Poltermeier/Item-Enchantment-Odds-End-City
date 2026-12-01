import {modifiedLevels} from './level-distribution.js';
import {candidatesAt, compatible, selectionOdds} from './enchantment-engine.js';
import {compileTable, chestOdds, anyHits} from './loot-engine.js';

export function createCalculator(data) {
  const pools = compileTable(data.loot);
  const candidatesCache = new Map();
  const profilesCache = new Map();

  function profiles(item) {
    if (profilesCache.has(item)) return profilesCache.get(item);
    if (!Object.hasOwn(data.items, item)) throw new Error('Choose an item from this loot table.');
    const result = pools.flatMap(pool => pool.entries.filter(entry => entry.id === item).map(entry => {
      if (!entry.enchant) return {pool, entry, distributions: [], byLevel: new Map()};
      const options = data.tags.enchantment[entry.enchant.tag];
      if (!options) throw new Error('Unknown enchantment tag.');
      const distributions = entry.enchant.levels.map(original => ({
        original, ...modifiedLevels(original, data.items[item].enchantability),
      }));
      const levels = [...new Set(distributions.flatMap(d => [...d.probabilities.keys()]))];
      const byLevel = new Map(levels.map(level => {
        const key = `${item}/${entry.enchant.tag}/${level}`;
        if (!candidatesCache.has(key)) {
          candidatesCache.set(key, candidatesAt(data.enchantments, item, options, level));
        }
        return [level, candidatesCache.get(key)];
      }));
      return {pool, entry, distributions, byLevel};
    }));
    profilesCache.set(item, result);
    return result;
  }

  function options(item, target = []) {
    const available = new Map();
    const seen = new Set(target.map(([id]) => id));
    for (const {byLevel} of profiles(item)) {
      for (const candidates of byLevel.values()) {
        if (!target.every(([id, level]) => candidates.some(c => c.id === id && c.level === level))) continue;
        for (const {id, level} of candidates) {
          if (seen.has(id) || !target.every(([selected]) => compatible(data.enchantments, id, selected))) continue;
          if (!available.has(id)) available.set(id, new Set());
          available.get(id).add(level);
        }
      }
    }
    return Object.fromEntries([...available].sort(([a], [b]) => a.localeCompare(b))
      .map(([id, levels]) => [id, [...levels].sort((a, b) => a - b)]));
  }

  function calculate({item, target, mode}, limit = 250000) {
    if (!['exact', 'at-least'].includes(mode)) throw new Error('Unknown calculation mode.');
    if (!Array.isArray(target) || target.some(pair => !Array.isArray(pair) || pair.length !== 2 ||
      !Object.hasOwn(data.enchantments, pair[0]) || !Number.isSafeInteger(pair[1]) || pair[1] < 1 ||
      pair[1] > data.enchantments[pair[0]].maxLevel)) throw new Error('Invalid enchantment or level.');
    const required = new Map(target);
    if (required.size !== target.length) throw new Error('Each enchantment may appear only once.');
    const started = performance.now();
    const budget = {states: 0, limit};
    const results = new Map();
    const analysis = [];
    const conflict = target.some(([a], i) => target.slice(i + 1).some(([b]) => !compatible(data.enchantments, a, b)));
    for (const {pool, entry, distributions, byLevel} of profiles(item)) {
      const base = entry.weight / pool.total;
      const result = results.get(pool) ?? {base: 0, p: 0, rolls: pool.rolls};
      result.base += base;
      results.set(pool, result);
      if (!entry.enchant) {
        if (!required.size) result.p += base;
        continue;
      }
      const branches = new Map([...byLevel].map(([level, candidates]) => [level, conflict ? {p: 0, paths: 0} :
        selectionOdds(data.enchantments, candidates, required, mode, level, budget)]));
      const originalLevels = distributions.map(({original, probabilities}) => ({
        level: original,
        conditional: [...probabilities].reduce((sum, [level, mass]) => sum + mass * branches.get(level).p, 0),
        modified: [...probabilities].sort(([a], [b]) => a - b),
      })).map(detail => ({...detail, contribution: detail.conditional / distributions.length}));
      const conditional = originalLevels.reduce((sum, detail) => sum + detail.contribution, 0);
      const modified = new Map();
      for (const detail of originalLevels) {
        for (const [level, p] of detail.modified) modified.set(level, (modified.get(level) ?? 0) + p / distributions.length);
      }
      result.p += base * conditional;
      analysis.push({
        originalLevels,
        modified: [...modified].sort(([a], [b]) => a - b),
        paths: [...branches].sort(([a], [b]) => a - b).map(([level, branch]) => [level, branch.paths]),
        weights: Object.fromEntries([...byLevel.values()].flat().map(c => [c.id, c.weight])),
        modelError: distributions.reduce((sum, d) => sum + d.errorBound / distributions.length, 0),
      });
    }
    const poolResults = [...results.values()].map(result => ({...result,
      p: Math.min(1, result.p), conditional: Math.min(1, result.p / result.base)}));
    const chest = chestOdds(poolResults);
    return {pools: poolResults, chest, ship: anyHits(chest, data.metadata.shipChests),
      analysis, states: budget.states, ms: performance.now() - started};
  }

  return {calculate, options};
}
