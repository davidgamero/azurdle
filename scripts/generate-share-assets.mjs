import { chromium } from '@playwright/test';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const favicon = await readFile(new URL('public/favicon.svg', root), 'utf8');
const iconContent = favicon.replace(/^\s*<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
const card = (await readFile(new URL('share-card.template.svg', import.meta.url), 'utf8')).replace('{{ICON_CONTENT}}', iconContent);
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  async function render(svg, width, height, filename) {
    await page.setViewportSize({ width, height });
    await page.setContent(`<html><head><style>html,body{margin:0;width:100%;height:100%}body>svg{display:block;width:100%;height:100%}</style></head><body>${svg}</body></html>`);
    await page.evaluate(() => document.fonts.ready);
    return page.screenshot({ path: fileURLToPath(new URL(`public/${filename}`, root)), omitBackground: true });
  }
  await render(card, 1200, 630, 'share-preview.png');
  await render(favicon, 180, 180, 'apple-touch-icon.png');
  const png = await render(favicon, 32, 32, 'favicon-32x32.png');

  // ICO directory with a PNG-compressed 32-bit image, supported by modern clients.
  const header = Buffer.alloc(22);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(1, 4);
  header[6] = 32; header[7] = 32;
  header.writeUInt16LE(1, 10);
  header.writeUInt16LE(32, 12);
  header.writeUInt32LE(png.length, 14);
  header.writeUInt32LE(header.length, 18);
  await writeFile(new URL('public/favicon.ico', root), Buffer.concat([header, png]));
  console.log('Generated 1200×630 share preview, 180×180 Apple icon, and PNG/ICO browser icons.');
} finally {
  await browser.close();
}
