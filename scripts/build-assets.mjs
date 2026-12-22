import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { transform } from 'esbuild';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const assets = [
  ['style.css', 'css'],
  ['script.js', 'js'],
  ['products-data.js', 'js'],
  ['product-page.js', 'js']
];

for (const [file, loader] of assets) {
  const source = await readFile(path.join(root, '_src', file), 'utf8');
  const result = await transform(source, {
    loader,
    minify: true,
    legalComments: 'none',
    target: 'es2020'
  });
  await writeFile(path.join(root, file), result.code, 'utf8');
}

console.log(`Minified ${assets.length} production assets with esbuild.`);
