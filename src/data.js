export const versions = {
  '1.21.8': {table: 'chests/end_city_treasure', label: 'End City Treasure'},
};

export async function loadData(version) {
  if (!Object.hasOwn(versions, version)) throw new Error('Unsupported Minecraft version.');
  const base = new URL(`../data/versions/${version}/`, import.meta.url);
  const read = async file => {
    const response = await fetch(new URL(file + '.json', base));
    if (!response.ok) throw new Error('Could not load Minecraft data.');
    return response.json();
  };
  const [items, enchantments, tags, metadata, loot] = await Promise.all([
    read('items'), read('enchantments'), read('tags'), read('metadata'),
    read(`loot-tables/${versions[version].table}`),
  ]);
  return {items, enchantments, tags, metadata, loot};
}
