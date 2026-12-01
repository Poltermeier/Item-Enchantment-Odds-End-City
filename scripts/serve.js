import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname, resolve, sep} from 'node:path';
import {fileURLToPath} from 'node:url';

const [port = '3000', prefix = '/'] = process.argv.slice(2);
const root = fileURLToPath(new URL('../dist', import.meta.url));
const types = {'.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript',
  '.json': 'application/json', '.png': 'image/png'};
createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (!path.startsWith(prefix)) return res.writeHead(404).end();
    const file = resolve(root, path.slice(prefix.length) || 'index.html');
    const mime = types[extname(file)];
    if (!file.startsWith(root + sep) || !mime) return res.writeHead(404).end();
    const content = await readFile(file);
    res.writeHead(200, {'Content-Type': mime + (mime.startsWith('image/') ? '' : '; charset=utf-8')}).end(content);
  } catch {
    res.writeHead(404).end();
  }
}).listen(Number(port), '0.0.0.0', () => console.log(`Listening on port ${port} at ${prefix}`));
