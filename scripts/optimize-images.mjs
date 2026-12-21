import sharp from 'sharp';
import path from 'node:path';
import { mkdir, readdir, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const imageDirectory = path.join(root, 'images');
const productFiles = (await readdir(imageDirectory)).filter((name) => /^product-(?:bnx-1101|bnx-1151|pnx-1301|tnx-1201)\.png$/.test(name));

for (const file of productFiles) {
  const input = path.join(imageDirectory, file);
  const metadata = await sharp(input).metadata();
  const base = path.parse(file).name;
  const widths = base.endsWith('bnx-1101') ? [260, 505]
    : base.endsWith('bnx-1151') ? [240, 387]
      : base.endsWith('pnx-1301') ? [180, 270]
        : [90, 139];

  for (const width of widths) {
    const target = path.join(imageDirectory, `${base}-${width}.webp`);
    await sharp(input).resize({ width: Math.min(width, metadata.width), withoutEnlargement: true }).webp({ quality: 82, effort: 5, alphaQuality: 90 }).toFile(target);
    const outputBytes = (await stat(target)).size;
    console.log(`${path.basename(target)}: ${outputBytes} bytes`);
  }
}
