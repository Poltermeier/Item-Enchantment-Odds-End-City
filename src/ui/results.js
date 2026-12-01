import {figure, percent, odds, name, rank, modes} from './format.js';

const node = (tag, text, className) => {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  if (className) element.className = className;
  return element;
};

function table(headers, rows, label) {
  const container = node('div', undefined, 'scroll-table');
  container.tabIndex = 0;
  container.setAttribute('role', 'region');
  container.setAttribute('aria-label', label);
  const table = node('table');
  const head = table.createTHead().insertRow();
  for (const header of headers) {
    const th = node('th', header);
    th.scope = 'col';
    head.append(th);
  }
  const body = table.createTBody();
  for (const row of rows) {
    const tr = body.insertRow();
    for (const value of row) tr.insertCell().textContent = value;
  }
  container.append(table);
  return container;
}

function section(label, content) {
  const detail = node('details');
  detail.append(node('summary', label), content);
  return detail;
}

export function renderResult(result, query, range, metadata) {
  const grid = document.querySelector('#results');
  const metrics = [
    ['Per treasure chest', result.chest, true],
    ['Per End Ship', result.ship, true],
    ...result.pools.flatMap(({p, base, conditional}, i, pools) => {
      const prefix = pools.length > 1 ? `Pool ${i + 1} · ` : '';
      return [[prefix + 'Per loot draw', p], [prefix + 'Base item per draw', base], [prefix + 'Enchantments given item', conditional]];
    }),
  ];
  grid.replaceChildren(...metrics.map(([label, p, featured]) => {
    const card = node('div', undefined, featured ? 'metric primary-metric' : 'metric');
    card.append(node('span', label), node('strong', percent(p)), node('small', odds(p)));
    return card;
  }));
  const description = query.target.map(([id, level]) => `${name(id)} ${rank(level)}`).join(', ') || 'No enchantments selected';
  document.querySelector('#result-query').textContent = `${name(query.item)} · ${modes[query.mode].label} · ${description}`;
  const detail = document.querySelector('#breakdown');
  detail.replaceChildren(node('p', `${figure(result.states)} memoized states · ${figure(result.ms)} ms · Java ${range.label} (reference data ${metadata.version})`, 'hint breakdown-title'));
  for (const [i, profile] of result.analysis.entries()) {
    if (result.analysis.length > 1) detail.append(node('h3', `Loot entry ${i + 1}`));
    const chart = node('div', undefined, 'chart');
    chart.setAttribute('aria-hidden', 'true');
    const max = Math.max(...profile.originalLevels.map(row => row.contribution));
    for (const row of profile.originalLevels) {
      const bar = node('span');
      bar.style.setProperty('--height', (max ? row.contribution / max * 100 : 0) + '%');
      if (!row.contribution) bar.style.visibility = 'hidden';
      bar.title = `Level ${row.level} · ${percent(row.contribution)}`;
      chart.append(bar);
    }
    const axis = node('div', undefined, 'axis');
    axis.append(node('span', String(profile.originalLevels[0].level)), node('span', String(profile.originalLevels.at(-1).level)));
    detail.append(node('h3', 'Contribution by original level', 'breakdown-title'), chart, axis,
      section('Original level data', table(['Level', 'Conditional odds', 'Contribution'],
        profile.originalLevels.map(row => [row.level, percent(row.conditional), percent(row.contribution)]), 'Original level contributions')),
      section('Modified levels and selection orders', table(['Level', 'Level probability', 'Successful orders'],
        profile.modified.map(([level, p], j) => [level, percent(p), figure(profile.paths[j][1])]), 'Modified levels and orders')),
      section('Candidate weights', table(['Enchantment', 'Weight'],
        Object.entries(profile.weights).sort().map(([id, weight]) => [name(id), weight]), 'Enchantment weights')),
      node('p', `The float approximation can change conditional odds by at most ${percent(profile.modelError)} in absolute terms under the independent random draw model. In At Least mode, an order ends as soon as the last requirement is met.`, 'hint breakdown-title'));
  }
  if (result.analysis.length) detail.append(node('p', 'Weighted selection paths are summed at each modified level. Chest odds average over the possible roll counts. Ship odds combine two independent chests.', 'hint'));
  else detail.append(node('p', 'This item is drawn directly from the loot pool without an enchantment roll. Chest odds average over the possible roll counts. Ship odds combine two independent chests.', 'hint'));
  const source = node('a', 'Algorithm and data sources');
  source.href = 'https://github.com/Poltermeier/Item-Enchantment-Odds-End-City/blob/main/docs/ALGORITHM.md';
  detail.append(source);
  document.querySelector('#empty').hidden = true;
  document.querySelector('#result-content').hidden = false;
}
