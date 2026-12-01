import assert from 'node:assert/strict';
import {localData} from './local-data.js';
import {compileTable} from '../src/engine/loot-engine.js';
import {createCalculator} from '../src/engine/probability-engine.js';

const versions = [
  {version: '1.21.8', poolWeight: 85, enchanted: 14, copper: false},
  {version: '1.21.9', poolWeight: 86, enchanted: 14, copper: true},
  {version: '26.3', poolWeight: 89, enchanted: 15, copper: true},
];
for (const {version, poolWeight, enchanted, copper} of versions) {
  const data = localData(version);
  assert.equal(data.metadata.version, version);
  assert.equal(data.metadata.shipChests, 2);
  const pools = compileTable(data.loot);
  assert.deepEqual(pools.map(p => p.total), [poolWeight, 15]);
  assert.deepEqual(pools.map(p => p.rolls), [[2, 3, 4, 5, 6], [1]]);
  const entries = pools.flatMap(p => p.entries.filter(e => e.enchant));
  assert.equal(entries.length, enchanted);
  const itemIds = new Set(entries.map(e => e.id));
  if (copper) {
    const armor = pools[0].entries.find(e => e.id === 'copper_horse_armor');
    assert(armor && armor.weight === 1 && !armor.enchant);
    itemIds.add(armor.id);
  }
  assert.deepEqual([...itemIds].sort(), Object.keys(data.items).sort());
  for (const entry of entries) {
    assert.deepEqual(entry.enchant.levels, Array.from({length: 20}, (_, i) => i + 20));
    assert.equal(entry.enchant.tag, 'on_random_loot');
    assert.equal(entry.weight, 3);
  }
  for (const [id, rule] of Object.entries(data.enchantments)) {
    assert(Number.isSafeInteger(rule.weight) && rule.weight > 0, id);
    assert(Number.isSafeInteger(rule.maxLevel) && rule.maxLevel > 0, id);
    for (const cost of [rule.minCost, rule.maxCost]) {
      assert(Number.isSafeInteger(cost.base) && Number.isSafeInteger(cost.per_level_above_first), id);
    }
    assert(rule.primary.every(item => rule.supported.includes(item)), id);
    assert(rule.excludes.every(id => Object.hasOwn(data.enchantments, id)), id);
  }
  for (const options of Object.values(data.tags.enchantment)) {
    assert(options.every(id => Object.hasOwn(data.enchantments, id)));
  }
  const calculator = createCalculator(data);
  for (const [id, item] of Object.entries(data.items)) {
    const plain = id === 'copper_horse_armor';
    assert(Number.isSafeInteger(item.enchantability) && (plain ? item.enchantability === 0 : item.enchantability > 0));
    assert.equal(Object.keys(calculator.options(id)).length > 0, !plain);
  }
  console.log(`Validated Java ${version} End City data.`);
}
