const cost = (rule, level) => rule.base + rule.per_level_above_first * (level - 1);

export function compatible(data, a, b) {
  return a !== b && !data[a].excludes.includes(b) && !data[b].excludes.includes(a);
}

export function candidatesAt(data, item, options, modified) {
  return options.flatMap(id => {
    const rule = data[id];
    if (!rule.primary.includes(item)) return [];
    for (let level = rule.maxLevel; level >= 1; level--) {
      if (modified >= cost(rule.minCost, level) && modified <= cost(rule.maxCost, level)) {
        return [{id, level, weight: rule.weight}];
      }
    }
    return [];
  });
}

export const continuation = level => Math.min(1, (level + 1) / 50);

export function selectionOdds(data, candidates, target, mode, initialLevel, budget) {
  if (candidates.length > 30) throw new Error('Candidate pool exceeds the supported size.');
  if (candidates.length === 0) {
    return {p: Number(target.size === 0), paths: Number(target.size === 0)};
  }
  if (mode === 'at-least' && !target.size) return {p: 1, paths: 1};
  const bits = candidates.map((_, i) => 1 << i);
  const full = (1 << candidates.length) - 1;
  const filters = candidates.map(a => candidates.reduce((mask, b, j) =>
    compatible(data, a.id, b.id) ? mask | bits[j] : mask, 0));
  const required = candidates.reduce((mask, entry, i) =>
    target.get(entry.id) === entry.level ? mask | bits[i] : mask, 0);
  if (candidates.filter(entry => target.get(entry.id) === entry.level).length !== target.size) {
    return {p: 0, paths: 0};
  }

  const exact = mode === 'exact';
  const memo = new Map();
  function visit(remaining, need, level, first) {
    if ((need & remaining) !== need) return {p: 0, paths: 0};
    if (!need && !exact) return {p: 1, paths: 1};
    if (!remaining) return {p: Number(!need), paths: Number(!need)};
    const key = `${remaining}/${need}/${level}/${first}`;
    const saved = memo.get(key);
    if (saved) return saved;
    if (++budget.states > budget.limit) throw new Error('State limit reached. Try a more specific enchantment combination.');
    const keepGoing = first ? 1 : continuation(level);
    let p = need ? 0 : 1 - keepGoing;
    let paths = Number(p > 0);
    const total = candidates.reduce((sum, entry, i) => remaining & bits[i] ? sum + entry.weight : sum, 0);
    for (const [i, entry] of candidates.entries()) {
      const bit = bits[i];
      if (!(remaining & bit) || (exact && !(need & bit))) continue;
      const branch = visit(remaining & filters[i], need & ~bit, first ? level : Math.floor(level / 2), false);
      p += keepGoing * entry.weight / total * branch.p;
      paths += branch.paths;
    }
    const result = {p, paths};
    memo.set(key, result);
    return result;
  }

  return visit(full, required, initialLevel, true);
}
