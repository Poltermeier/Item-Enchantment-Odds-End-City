import {loadData} from '../data.js';
import {createCalculator} from '../engine/probability-engine.js';

const calculators = new Map();
self.onmessage = async ({data: {version, query}}) => {
  try {
    if (!calculators.has(version)) calculators.set(version, loadData(version).then(createCalculator));
    const calculator = await calculators.get(version);
    self.postMessage({result: calculator.calculate(query)});
  } catch (error) {
    self.postMessage({error: error.message});
  }
};
