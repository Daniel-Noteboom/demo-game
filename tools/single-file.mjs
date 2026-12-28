// Packs the game into one HTML file that opens with a double click, for trying a branch without a server.
//   node tools/single-file.mjs out.html [view]     view: 2d, 3d or behind, unless the address or the menu says otherwise
import { readFile, writeFile } from 'node:fs/promises';

const [out, view] = process.argv.slice(2), root = new URL('../', import.meta.url);
if (!out) throw new Error('Say where to write it: node tools/single-file.mjs out.html [view]');
const read = (file) => readFile(new URL(file, root), 'utf8');
const inline = async (file) => `<script>\n${(await read(file)).replaceAll('</script', '<\\/script')}\n</script>`;

const page = await read('index.html'), tags = [...page.matchAll(/<script src="([^"]+)"><\/script>/g)];
const scripts = new Map(await Promise.all(tags.map(async ([tag, file]) => [tag, await inline(file)])));
const three = await inline('vendor/three.min.js'); // the game would fetch it, which a file can't
const choice = view ? `\n<script>if (!params.has('view')) params.set('view', ${JSON.stringify(view)});</script>` : '';
await writeFile(out, page.replace(/<script src="[^"]+"><\/script>/g, (tag) => (tag.includes('phaser') ? `${scripts.get(tag)}\n${three}` : tag.includes('js/config.js') ? scripts.get(tag) + choice : scripts.get(tag))));
