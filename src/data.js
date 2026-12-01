const table = 'chests/end_city_treasure';

// Members of each range share the same End City odds. See docs/VERSION_COVERAGE.md.
const releasesByRange = [
  ['1.21.8', [
    '1.11.1', '1.11.2', '1.12', '1.12.1', '1.12.2', '1.13', '1.13.1', '1.13.2',
  ]],
  ['1.21.8', [
    '1.14.3', '1.14.4', '1.15', '1.15.1', '1.15.2',
    '1.16', '1.16.1', '1.16.2', '1.16.3', '1.16.4', '1.16.5',
    '1.17', '1.17.1', '1.18', '1.18.1', '1.18.2',
    '1.19', '1.19.1', '1.19.2', '1.19.3', '1.19.4',
    '1.20', '1.20.1', '1.20.2', '1.20.3', '1.20.4', '1.20.5', '1.20.6',
    '1.21', '1.21.1', '1.21.2', '1.21.3', '1.21.4', '1.21.5', '1.21.6', '1.21.7', '1.21.8',
  ]],
  ['1.21.9', ['1.21.9', '1.21.10']],
  ['26.3', ['1.21.11', '26.1', '26.1.1', '26.1.2', '26.2', '26.3']],
];

export const versionRanges = releasesByRange.map(([reference, releases]) => {
  const first = releases[0];
  const last = releases.at(-1);
  return {id: `${first}-${last}`, label: `${first}–${last}`, releases, reference};
}).reverse();

export function versionRangeFor(id) {
  return versionRanges.find(range => range.id === id || range.releases.includes(id));
}

export async function loadData(version) {
  const range = versionRangeFor(version);
  if (!range) throw new Error('Unsupported Minecraft version.');
  const base = new URL(`../data/versions/${range.reference}/`, import.meta.url);
  const read = async file => {
    const response = await fetch(new URL(file + '.json', base));
    if (!response.ok) throw new Error('Could not load Minecraft data.');
    return response.json();
  };
  const [items, enchantments, tags, metadata, loot] = await Promise.all([
    read('items'), read('enchantments'), read('tags'), read('metadata'),
    read(`loot-tables/${table}`),
  ]);
  return {items, enchantments, tags, metadata, loot};
}

export const lootTableLabel = 'End City Treasure';
