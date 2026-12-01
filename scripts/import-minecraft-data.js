import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {mkdtemp, mkdir, writeFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {gunzipSync} from 'node:zlib';
import {entryFunctions} from '../src/engine/loot-engine.js';

const reports = {
  '1.21.8': 'eb65724be139c7a80f5074725537f76c27633d44',
  '1.21.9': 'e85a17c2e574c2103b0f28da9c02219a81b53297',
  '26.3': 'd96c75fec200c4580dd75e033a76341521165461',
};
const version = process.argv[2] ?? '1.21.8';
if (!Object.hasOwn(reports, version)) throw new Error('No pinned data sources for ' + version);
const reportCommit = reports[version];
const manifestUrl = 'https://piston-meta.mojang.com/mc/game/version_manifest_v2.json';
const reportUrl = `https://raw.githubusercontent.com/misode/mcmeta/${reportCommit}/item_components/data.json`;
const table = 'chests/end_city_treasure';
const root = new URL(`../data/versions/${version}/`, import.meta.url);
const temp = await mkdtemp(join(tmpdir(), 'end-city-import-'));

async function bytes(url, sha1) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${response.status} fetching ${url}`);
  const buffer = Buffer.from(await response.arrayBuffer());
  if (sha1 && createHash('sha1').update(buffer).digest('hex') !== sha1) {
    throw new Error(`Checksum mismatch for ${url}`);
  }
  return buffer;
}

const unzip = (jar, ...args) => execFileSync('unzip', [...args.slice(0, 1), jar, ...args.slice(1)], {maxBuffer: 64 * 1024 * 1024});
const id = value => value.replace(/^minecraft:/, '');
const sorted = object => Object.fromEntries(Object.entries(object).sort(([a], [b]) => a.localeCompare(b)));
async function save(name, value) {
  await writeFile(new URL(name + '.json', root), JSON.stringify(value, null, 2) + '\n');
}

try {
  const manifest = JSON.parse(await bytes(manifestUrl));
  const entry = manifest.versions.find(release => release.id === version);
  const release = JSON.parse(await bytes(entry.url, entry.sha1));
  const outer = join(temp, 'server.jar');
  await writeFile(outer, await bytes(release.downloads.server.url, release.downloads.server.sha1));
  const jar = join(temp, 'game.jar');
  await writeFile(jar, unzip(outer, '-p', `META-INF/versions/${version}/server-${version}.jar`));
  const files = unzip(jar, '-Z1').toString().trim().split('\n');
  const read = path => unzip(jar, '-p', 'data/minecraft/' + path);
  const json = path => JSON.parse(read(path + '.json'));
  const tags = {item: {}, enchantment: {}};
  function resolve(value, registry, stack = []) {
    if (Array.isArray(value)) return [...new Set(value.flatMap(item => resolve(item, registry, stack)))];
    if (typeof value === 'object') {
      if (value.required === false) throw new Error('Unsupported optional tag entry');
      return resolve(value.id, registry, stack);
    }
    if (!value.startsWith('#')) return [id(value)];
    const tag = id(value.slice(1));
    if (stack.includes(tag)) throw new Error('Circular tag: ' + tag);
    if (!Object.hasOwn(tags[registry], tag)) {
      const data = json(`tags/${registry}/${tag}`);
      tags[registry][tag] = resolve(data.values, registry, [...stack, tag]).sort();
    }
    return tags[registry][tag];
  }

  const loot = json('loot_table/' + table);
  const itemIds = new Set();
  for (const pool of loot.pools) {
    for (const item of pool.entries) {
      for (const fn of entryFunctions(item)) {
        if (fn.function !== 'minecraft:enchant_with_levels') continue;
        itemIds.add(id(item.name));
        resolve(fn.options, 'enchantment');
      }
    }
  }

  const components = JSON.parse(await bytes(reportUrl));
  const items = Object.fromEntries([...itemIds].sort().map(item => [
    item, {enchantability: components[item]['minecraft:enchantable'].value}
  ]));

  if (loot.pools.some(pool => pool.entries.some(entry => entry.name === 'minecraft:copper_horse_armor'))) {
    items.copper_horse_armor = {enchantability: 0};
  }

  const enchantments = {};
  for (const path of files.filter(path => /^data\/minecraft\/enchantment\/[^/]+\.json$/.test(path))) {
    const name = path.split('/').at(-1).slice(0, -5);
    const d = JSON.parse(unzip(jar, '-p', path));
    enchantments[name] = {
      supported: resolve(d.supported_items, 'item').filter(item => itemIds.has(item)),
      primary: resolve(d.primary_items ?? d.supported_items, 'item').filter(item => itemIds.has(item)),
      excludes: resolve(d.exclusive_set ?? [], 'enchantment'),
      weight: d.weight, maxLevel: d.max_level, minCost: d.min_cost, maxCost: d.max_cost,
    };
  }

  // NBT strings use a two-byte big-endian length. Count the exact "Chest"
  // markers consumed by EndCityPiece.handleDataMarker in this template.
  const ship = gunzipSync(read('structure/end_city/ship.nbt'));
  const marker = Buffer.from('\x00\x05Chest');
  let shipChests = 0;
  for (let at = ship.indexOf(marker); at >= 0; at = ship.indexOf(marker, at + marker.length)) shipChests++;

  await mkdir(new URL('loot-tables/chests/', root), {recursive: true});
  await Promise.all([
    save('items', sorted(items)), save('enchantments', sorted(enchantments)),
    save('tags', {item: sorted(tags.item), enchantment: sorted(tags.enchantment)}),
    save('loot-tables/' + table, loot),
    save('metadata', {version, table, shipChests, server: release.downloads.server,
      mappings: release.downloads.server_mappings, itemComponents: reportUrl}),
  ]);
  console.log(`Imported ${Object.keys(items).length} items, ${Object.keys(enchantments).length} enchantments and ${shipChests} ship chests.`);
} finally {
  await rm(temp, {recursive: true, force: true});
}
