const itemType = 'minecraft:item';
const enchantFunction = 'minecraft:enchant_with_levels';
const uniform = 'minecraft:uniform';

export function integers(provider) {
  if (Number.isSafeInteger(provider) && provider >= 0) return [provider];
  if (provider?.type !== uniform || !Number.isSafeInteger(provider.min) ||
      !Number.isSafeInteger(provider.max) || provider.min < 0 || provider.max < provider.min ||
      provider.max - provider.min > 1000) throw new Error('Unsupported number provider.');
  return Array.from({length: provider.max - provider.min + 1}, (_, i) => provider.min + i);
}

// Java 26.3 encodes these single entry functions as typed modifiers.
export function entryFunctions(entry) {
  if (entry.modifier === undefined) return entry.functions ?? [];
  if (entry.functions !== undefined || !entry.modifier?.type) throw new Error('Unsupported loot modifier.');
  const {type, ...options} = entry.modifier;
  return [{...options, function: type}];
}

export function compileTable(table) {
  if (table.type !== 'minecraft:chest' || table.functions?.length || table.conditions?.length || table.modifier || table.condition) {
    throw new Error('Unsupported loot table.');
  }
  return table.pools.map(pool => {
    if (pool.conditions?.length || pool.functions?.length || pool.condition || pool.modifier || (pool.bonus_rolls ?? 0) !== 0) {
      throw new Error('Unsupported loot pool.');
    }
    const entries = pool.entries.map(entry => {
      if (![itemType, 'minecraft:empty'].includes(entry.type) || entry.conditions?.length || entry.condition || (entry.quality ?? 0) !== 0) {
        throw new Error('Unsupported loot entry.');
      }
      const functions = entryFunctions(entry);
      if (functions.length > 1 || functions.some(fn =>
        ![enchantFunction, 'minecraft:set_count'].includes(fn.function) || fn.conditions?.length || fn.condition)) {
        throw new Error('Unsupported loot function.');
      }
      const fn = functions.find(fn => fn.function === enchantFunction);
      if (fn && !/^#minecraft:[a-z_/]+$/.test(fn.options ?? '')) {
        throw new Error('Unsupported enchantment options.');
      }
      const weight = entry.weight ?? 1;
      if (!Number.isSafeInteger(weight) || weight < 1) throw new Error('Invalid entry weight.');
      return {id: entry.name?.replace(/^minecraft:/, ''), weight,
        enchant: fn && {levels: integers(fn.levels), tag: fn.options.slice('#minecraft:'.length)}};
    });
    const total = entries.reduce((sum, entry) => sum + entry.weight, 0);
    if (total === 0) throw new Error('Empty loot pool.');
    return {total, entries, rolls: integers(pool.rolls)};
  });
}

export const anyHits = (p, rolls) => rolls === 0 ? 0 : -Math.expm1(rolls * Math.log1p(-p));

export function chestOdds(poolResults) {
  return Math.max(0, -Math.expm1(poolResults.reduce((logMiss, {p, rolls}) => {
    const hit = rolls.reduce((sum, n) => sum + anyHits(p, n), 0) / rolls.length;
    return logMiss + Math.log1p(-hit);
  }, 0)));
}
