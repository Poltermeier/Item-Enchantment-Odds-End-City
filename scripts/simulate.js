import {localData} from './local-data.js';
import {simulate} from '../src/engine/monte-carlo.js';
import {createCalculator} from '../src/engine/probability-engine.js';

const [item = 'diamond_sword', mode = 'at-least', enchantments = 'unbreaking:3', trials = '100000', seed = '12108'] =
  process.argv.slice(2);
const target = enchantments ? enchantments.split(',').map(p => {
  const [id, level] = p.split(':');
  return [id, Number(level)];
}) : [];
const query = {item, target, mode};
const data = localData();
const odds = createCalculator(data).calculate(query);
const simulation = simulate(data, query, {trials: Number(trials), seed: Number(seed)});
console.log(JSON.stringify({query, analytical: {conditional: odds.pools[0].conditional,
  chest: odds.chest, ship: odds.ship}, simulation}, null, 2));
