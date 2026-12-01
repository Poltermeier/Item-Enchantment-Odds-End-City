import {readFileSync} from 'node:fs';

export function localData(version = '1.21.8') {
  const read = file => JSON.parse(readFileSync(new URL(`../data/versions/${version}/${file}.json`, import.meta.url)));
  const metadata = read('metadata');
  return {metadata, loot: read('loot-tables/' + metadata.table),
    items: read('items'), enchantments: read('enchantments'), tags: read('tags')};
}
