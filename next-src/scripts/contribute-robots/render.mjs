// Renders scene.js to <out>/color.png and <out>/ids.png. Then run finish.py to ink
// the outlines and write public/assets/art/contribute-review.webp.
// Needs three and playwright, which the site itself doesn't ship:
//   THREE_DIR=/path/to/node_modules/three node scripts/contribute-robots/render.mjs <out>
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const here = dirname(fileURLToPath(import.meta.url)), three = process.env.THREE_DIR;
const page = `<script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}</script>
<script type="module">import { render } from '/scene.js'; window.png = render(4096);</script>`;
const server = createServer(async (req, res) => {
  if (req.url === '/') return res.setHeader('content-type', 'text/html').end(page);
  try {
    const body = await readFile(req.url.startsWith('/three/') ? join(three, req.url.slice(7)) : join(here, 'scene.js'));
    res.setHeader('content-type', 'text/javascript').end(body);
  } catch { res.writeHead(404).end(); }
}).listen(0);
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const tab = await browser.newPage();
tab.on('pageerror', e => console.error(e)); tab.on('console', m => m.type() === 'error' && console.error(m.text()));
await tab.goto(`http://localhost:${server.address().port}/`);
await tab.waitForFunction(() => window.png, null, { timeout: 120000 });
for (const [i, name] of ['color', 'ids'].entries()) {
  const url = await tab.evaluate(n => window.png[n], i);
  await writeFile(join(process.argv[2], `${name}.png`), Buffer.from(url.split(',')[1], 'base64'));
}
await browser.close(); server.close();
