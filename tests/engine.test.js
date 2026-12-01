import test from 'node:test';
import assert from 'node:assert/strict';
import {modifiedLevels} from '../src/engine/level-distribution.js';
import {sampleModified, simulate, wilson} from '../src/engine/monte-carlo.js';
import {candidatesAt, compatible, continuation, selectionOdds} from '../src/engine/enchantment-engine.js';
import {compileTable, anyHits, chestOdds} from '../src/engine/loot-engine.js';
import {createCalculator} from '../src/engine/probability-engine.js';
import {percent} from '../src/ui/format.js';
import {localData} from '../scripts/local-data.js';
import {enumerate} from './reference.js';

const close = (actual, expected, tolerance = 1e-12) =>
  assert(Math.abs(actual - expected) <= tolerance, `${actual} ≠ ${expected}`);
const data = localData();
const calculator = createCalculator(data);
const candidates = [
  {id: 'a', level: 2, weight: 5}, {id: 'b', level: 1, weight: 3},
  {id: 'c', level: 1, weight: 2}, {id: 'd', level: 1, weight: 1},
];
const rules = {a: {excludes: ['c']}, b: {excludes: []}, c: {excludes: []}, d: {excludes: []}};
const run = (c, t, mode, n) => selectionOdds(rules, c, new Map(t), mode, n, {limit: 1000, states: 0}).p;

test('normalizes each level distribution, for all supported enchantability values', () => {
  for (const enchantability of new Set(Object.values(data.items).map(d => d.enchantability))) {
    for (let l = 20; l < 40; l++) {
      const {probabilities, errorBound} = modifiedLevels(l, enchantability);
      const masses = [...probabilities.values()];
      assert(masses.every(p => p > 0 && p < 1));
      close(masses.reduce((a, b) => a + b), 1);
      assert(errorBound > 0 && errorBound < 0.0002);
    }
  }
  close(modifiedLevels(19, 0).probabilities.get(20), 11 / 36);
  assert.deepEqual([...modifiedLevels(0, 0).probabilities], [[1, 1]]);
});

test('rounds a positive half upwards using float operations and clamps to one', () => {
  const values = [0, 0, 0.5, 0];
  assert.equal(sampleModified(19, 0, () => values.shift()), 19);
  const tie = [0, 0, 0.5, 0.25];
  assert.equal(sampleModified(39, 0, () => tie.shift()), 39);
  assert.equal(sampleModified(0, 0, () => 0), 1);
});

test('uses primary item rules, inclusive cost bounds, highest rank and bidirectional exclusions', () => {
  assert(compatible(rules, 'a', 'b'));
  assert(!compatible(rules, 'a', 'a'));
  assert(!compatible(rules, 'c', 'a'));
  const opts = ['sharpness'];
  assert.equal(candidatesAt(data.enchantments, 'diamond_sword', opts, 45)[0].level, 5);
  assert.equal(candidatesAt(data.enchantments, 'diamond_sword', opts, 1)[0].level, 1);
  assert.deepEqual(candidatesAt(data.enchantments, 'diamond_sword', opts, 0), []);
  assert(data.enchantments.sharpness.supported.includes('diamond_sword'));
  const thorns = data.enchantments.thorns;
  assert(thorns.supported.includes('diamond_boots'));
  assert(!thorns.primary.includes('diamond_boots'));
  assert.deepEqual(candidatesAt(data.enchantments, 'diamond_boots', ['thorns'], 30), []);
});

test('applies a mandatory first draw, inclusive continuation, then halves current level', () => {
  assert.equal(continuation(0), 0.02);
  assert.equal(continuation(49), 1);
  assert.equal(continuation(60), 1);
  const [a, b, , d] = candidates;
  close(run([a, b], [['a', 2]], 'exact', 24), 5 / 8 * 0.5);
  close(run([a, b], [['a', 2], ['b', 1]], 'exact', 24), 0.5);
  close(run([a], [['a', 2]], 'exact', 50), 1);
  close(run([a, b, d], [['a', 2], ['b', 1]], 'exact', 24),
    .5 * .74 * (5 / 9 * 3 / 4 + 3 / 9 * 5 / 6));
  assert.equal(run([a, b], [['a', 2]], 'exact', 49), 0);
});

test('memoized path sum agrees with exhaustive enumeration in both modes', () => {
  for (const level of [0, 19, 36, 49, 55]) {
    for (const target of [[], [['a', 2]], [['a', 2], ['b', 1]], [['a', 2], ['c', 1]], [['d', 2]]]) {
      for (const mode of ['exact', 'at-least']) {
        const exhaustive = enumerate(candidates, [['a', 'c']], target, mode, level);
        close(run(candidates, target, mode, level), exhaustive.reduce((sum, path) => sum + path.p, 0));
      }
    }
  }
  const exactSets = new Map();
  for (const path of enumerate(candidates, [['a', 'c']], [], 'at-least', 35)) {
    const key = path.order.toSorted().join('');
    exactSets.set(key, (exactSets.get(key) ?? 0) + path.p);
  }
  close([...exactSets.values()].reduce((a, b) => a + b), 1);
  close([...exactSets].reduce((sum, [key, p]) => sum + p - run(candidates,
    [...key].map(id => [id, candidates.find(c => c.id === id).level]), 'exact', 35), 0), 0);
});

test('handles variable rolls, independent pools and tiny probabilities', () => {
  const pool = {p: 0.25, rolls: [0, 1, 2]};
  close(chestOdds([pool]), (0 + .25 + .4375) / 3);
  close(chestOdds([pool, {p: .5, rolls: [1]}]), 1 - (1 - (.25 + .4375) / 3) * .5);
  assert.equal(chestOdds([{p: 1, rolls: [0]}]), 0);
  assert.equal(anyHits(1, 2), 1);
  close(anyHits(1e-25, 2) / 1e-25, 2);
  assert(chestOdds([{p: 1e-25, rolls: [2, 3]}]) > 0);
  assert.equal(percent(1e-42), '1.0000e-40%');
  assert.throws(() => compileTable({...data.loot, pools: [{conditions: [{}]}]}), /Unsupported/);
});

test('all supported items produce bounded results and level-dependent options', () => {
  for (const item of Object.keys(data.items)) {
    const opts = calculator.options(item);
    const target = Object.entries(opts).slice(0, 1).map(([id, levels]) => [id, levels.at(-1)]);
    const atLeast = calculator.calculate({item, target, mode: 'at-least'});
    const exact = calculator.calculate({item, target, mode: 'exact'});
    close(atLeast.pools[0].base, 3 / 85);
    for (const result of [atLeast, exact]) {
      for (const p of [result.chest, result.ship, result.pools[0].p, result.pools[0].conditional]) {
        assert(p >= 0 && p <= 1);
      }
    }
    assert(atLeast.chest >= exact.chest);
    const next = Object.entries(calculator.options(item, target))[0];
    const constrained = [...target, [next[0], next[1][0]]];
    const query = {item, target: constrained, mode: 'at-least'};
    const constrainedOdds = calculator.calculate(query).chest;
    assert(constrainedOdds > 0 && constrainedOdds <= atLeast.chest);
    assert.equal(constrainedOdds, calculator.calculate({...query, target: constrained.toReversed()}).chest);
  }
  const query = {item: 'diamond_sword', target: [['sharpness', 4], ['smite', 4]], mode: 'at-least'};
  assert.equal(calculator.calculate(query).chest, 0);
  assert.throws(() => calculator.calculate({...query, target: [['sharpness', 6]]}), /Invalid/);
  assert.throws(() => calculator.calculate({...query, target: [['sharpness', 4], ['sharpness', 4]]}), /once/);
  assert.throws(() => calculator.calculate({...query, target: [['sharpness', 4]]}, 1), /State limit/);
});

test('matches seeded independent Monte Carlo on the supported loot table', () => {
  const fixtures = [
    {query: {item: 'diamond_sword', target: [['unbreaking', 3]], mode: 'at-least'},
      trials: 1500000, seed: 12108},
    {query: {item: 'diamond_boots', target: [['protection', 4], ['unbreaking', 3]], mode: 'exact'},
      trials: 250000, seed: 9188},
  ];
  for (const {query, trials, seed} of fixtures) {
    const a = calculator.calculate(query);
    const b = simulate(data, query, {trials, seed});
    for (const [analytical, sampled] of [[a.chest, b.chest], [a.ship, b.ship], [a.pools[0].conditional, b.conditional]]) {
      const [lower, upper] = sampled.interval;
      assert(analytical >= lower && analytical <= upper, `${analytical} outside [${lower}, ${upper}]`);
    }
  }
  assert.equal(wilson(0, 10).interval[0], 0);
  assert.equal(wilson(10, 10).interval[1], 1);
  assert.deepEqual(wilson(0, 0).interval, [0, 1]);
});

test('uses the modern pool weights, plain copper armor and spear enchantments', () => {
  for (const [version, weight] of [['1.21.9', 86], ['26.3', 89]]) {
    const calculator = createCalculator(localData(version));
    const copper = {item: 'copper_horse_armor', target: [], mode: 'exact'};
    const result = calculator.calculate(copper);
    assert.equal(result.pools[0].base, 1 / weight);
    assert.equal(result.pools[0].conditional, 1);
    assert.deepEqual(result.analysis, []);
    const expectedChest = [2, 3, 4, 5, 6].reduce((sum, n) => sum + 1 - (1 - 1 / weight) ** n, 0) / 5;
    assert(Math.abs(result.chest - expectedChest) < 1e-14);
    assert(Math.abs(result.ship - (1 - (1 - expectedChest) ** 2)) < 1e-14);
    assert.equal(calculator.calculate({...copper, target: [['mending', 1]]}).chest, 0);
    const sword = calculator.calculate({item: 'diamond_sword', target: [['sharpness', 4]], mode: 'at-least'});
    assert.equal(sword.pools[0].base, 3 / weight);
  }
  const latest = createCalculator(localData('26.3'));
  assert(latest.options('diamond_spear').lunge.includes(3));
  assert(latest.calculate({item: 'diamond_spear', target: [['lunge', 3]], mode: 'at-least'}).chest > 0);
});
