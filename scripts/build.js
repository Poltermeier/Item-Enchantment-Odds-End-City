import {cp, mkdir, rm} from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const dist = new URL('dist/', root);
await rm(dist, {recursive: true, force: true});
await mkdir(dist);
for (const path of ['index.html', 'css', 'assets', 'data', 'src']) {
  await cp(new URL(path, root), new URL(path, dist), {
    recursive: true,
    filter: source => !source.endsWith('/monte-carlo.js'),
  });
}
console.log('Prepared dist/ for GitHub Pages.');
