import {loadData, lootTableLabel, versionRangeFor, versionRanges} from './data.js';
import {createCalculator} from './engine/probability-engine.js';
import {name, rank, modes} from './ui/format.js';
import {renderResult} from './ui/results.js';

const el = id => document.getElementById(id);
const form = el('query');
const version = el('version');
const location = el('location');
const item = el('item');
const enchantment = el('enchantment');
const level = el('rank');
let worker;
let calculator;
let data;
let target = [];
let available = {};

function fill(select, options) {
  select.replaceChildren(...options.map(([value, label]) => new Option(label, value)));
}

function message(text = '', error = false) {
  el('status').textContent = text;
  el('status').classList.toggle('error', error);
}

function setBusy(busy) {
  el('calculate').disabled = busy || !calculator;
  el('share').disabled = !calculator;
  el('cancel').hidden = !busy;
  el('results-panel').setAttribute('aria-busy', String(busy));
}

function resetResult() {
  setBusy(false);
  el('result-content').hidden = true;
  el('empty').hidden = false;
  message();
}

function cancelWork() {
  if (!el('cancel').hidden) {
    worker?.terminate();
    worker = undefined;
  }
}

function updateRanks() {
  fill(level, (available[enchantment.value] ?? []).map(l => [l, rank(l)]));
  level.disabled = !level.options.length;
  el('add').disabled = level.disabled;
}

function updateTarget() {
  available = calculator.options(item.value, target);
  fill(enchantment, Object.keys(available).map(id => [id, name(id)]));
  enchantment.disabled = !enchantment.options.length;
  if (enchantment.disabled) fill(enchantment, [['', 'No more compatible options']]);
  updateRanks();
  el('selected').replaceChildren(...target.map(([id, l], i) => {
    const li = document.createElement('li');
    const label = `${name(id)} ${rank(l)}`;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'remove';
    button.textContent = 'Remove';
    button.setAttribute('aria-label', `Remove ${label}`);
    button.addEventListener('click', () => {
      target = target.filter((_, j) => j !== i);
      cancelWork();
      updateTarget();
      resetResult();
      const next = el('selected').querySelectorAll('button')[i] ?? enchantment;
      next.focus();
    });
    li.append(label, button);
    return li;
  }));
  el('no-selection').hidden = target.length > 0;
  el('enchantment-count').textContent = `${target.length} selected`;
  const icon = el('item-icon');
  if (icon.dataset.item === item.value) return;
  icon.dataset.item = item.value;
  const path = `assets/minecraft/textures/item/${item.value}.png`;
  const sources = [
    `https://cdn.jsdelivr.net/gh/InventivetalentDev/minecraft-assets@26.3/${path}`,
    `https://raw.githubusercontent.com/InventivetalentDev/minecraft-assets/26.3/${path}`,
    `https://assets.mcasset.cloud/26.3/${path}`,
  ];
  let source = 0;
  icon.hidden = true;
  icon.onload = () => { icon.hidden = false; };
  icon.onerror = () => {
    source++;
    if (source < sources.length) icon.src = sources[source];
  };
  icon.src = sources[source];
}

function query() {
  return {item: item.value, target, mode: new FormData(form).get('mode')};
}

function updateMode() {
  el('mode-hint').textContent = modes[query().mode].hint;
}

async function setup(params) {
  calculator = undefined;
  resetResult();
  for (const field of [version, item, enchantment, level, el('add')]) field.disabled = true;
  for (const button of el('selected').querySelectorAll('button')) button.disabled = true;
  message('Loading Minecraft data…');
  try {
    const loaded = await loadData(version.value);
    data = loaded;
    calculator = createCalculator(data);
    fill(location, [[data.metadata.table, lootTableLabel]]);
    fill(item, Object.keys(data.items).map(id => [id, name(id)]));
    item.value = 'diamond_sword' in data.items ? 'diamond_sword' : item.options[0].value;
    item.disabled = false;
    target = [];
    let invalid = params && (params.get('v') && versionRangeFor(params.get('v'))?.id !== version.value ||
      params.get('table') && params.get('table') !== location.value);
    if (params && !invalid) {
      const savedItem = params.get('item');
      const mode = params.get('mode');
      if (savedItem && Object.hasOwn(data.items, savedItem)) item.value = savedItem;
      else if (savedItem) invalid = true;
      if (mode && Object.hasOwn(modes, mode)) form.elements.mode.value = mode;
      else if (mode) invalid = true;
      for (const entry of params.getAll('e')) {
        const [id, rank, extra] = entry.split(':');
        const choices = calculator.options(item.value, target);
        if (extra === undefined && Object.hasOwn(choices, id) && choices[id].includes(Number(rank))) target.push([id, Number(rank)]);
        else invalid = true;
      }
    }
    updateTarget();
    updateMode();
    setBusy(false);
    message(invalid ? 'This link contains unavailable settings. Review the restored configuration.' : '', invalid);
  } catch (error) {
    message(error.message, true);
  } finally {
    version.disabled = false;
  }
}

version.addEventListener('change', () => {
  cancelWork();
  const previous = query();
  const params = new URLSearchParams({item: previous.item, mode: previous.mode});
  for (const [id, rank] of previous.target) params.append('e', `${id}:${rank}`);
  setup(params);
});
item.addEventListener('change', () => {
  cancelWork();
  target = [];
  updateTarget();
  resetResult();
});
enchantment.addEventListener('change', updateRanks);
el('add').addEventListener('click', () => {
  cancelWork();
  target = [...target, [enchantment.value, Number(level.value)]];
  updateTarget();
  resetResult();
  (enchantment.disabled ? el('calculate') : enchantment).focus();
});
form.addEventListener('change', event => {
  if (event.target.name !== 'mode') return;
  cancelWork();
  updateMode();
  resetResult();
});
el('cancel').addEventListener('click', () => {
  cancelWork();
  resetResult();
  message('Calculation cancelled.');
  el('calculate').focus();
});
el('share').addEventListener('click', async () => {
  const {item, target, mode} = query();
  const url = new URL(window.location.href);
  url.hash = '';
  url.search = new URLSearchParams({v: version.value, table: location.value, item, mode});
  for (const [id, l] of target) url.searchParams.append('e', `${id}:${l}`);
  try {
    await navigator.clipboard.writeText(url.href);
    message('Link copied.');
  } catch {
    window.history.replaceState(null, '', url.href);
    message('Share link is ready in the address bar.');
  }
});
form.addEventListener('submit', event => {
  event.preventDefault();
  if (el('calculate').disabled) return;
  const current = query();
  resetResult();
  setBusy(true);
  message('Calculating odds…');
  function failed(error) {
    worker?.terminate();
    worker = undefined;
    setBusy(false);
    message(error, true);
  }
  try {
    worker ??= new Worker(new URL('./workers/calculation-worker.js', import.meta.url), {type: 'module'});
    worker.onerror = () => failed('Could not start the calculation worker. Reload and try again.');
    worker.onmessage = ({data: {result, error}}) => {
      if (error) return failed(error);
      renderResult(result, current, versionRangeFor(version.value), data.metadata);
      setBusy(false);
      message(result.chest ? 'Calculation complete.' : 'This combination cannot be found in this loot table in the selected mode.');
    };
    worker.postMessage({version: version.value, query: current});
  } catch (error) {
    failed(error.message);
  }
});

const params = new URLSearchParams(window.location.search);
fill(version, versionRanges.map(({id, label}) => [id, label]));
version.value = (versionRangeFor(params.get('v')) ?? versionRanges[0]).id;
updateMode();
setup(params);
