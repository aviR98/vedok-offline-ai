#!/usr/bin/env node
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { deflateSync, inflateSync } from 'node:zlib';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const PRIMARY_HEX = '#1D6A4F';
const PAPER_HEX = '#F6F5F1';
const STROKE_WIDTH = 1.75;

const EXPECTED_BOOK_OPEN_PATHS = [
  'M12 5v16',
  'M20.001 19A2 2 0 0 0 22 17V5a2 2 0 0 0-1.999-2L16 3.002A5 5 0 0 0 12 5a5 5 0 0 0-4-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 1.999 2H8a5 5 0 0 1 4 2 5 5 0 0 1 4-2z',
];

async function loadBookOpenPaths() {
  const iconModulePath = path.join(
    ROOT_DIR,
    'mobile/node_modules/lucide-react-native/dist/esm/icons/book-open.mjs',
  );
  if (!existsSync(iconModulePath)) {
    return EXPECTED_BOOK_OPEN_PATHS;
  }

  const source = readFileSync(iconModulePath, 'utf8');
  const matches = [...source.matchAll(/d:\s*"([^"]+)"/g)].map((m) => m[1]);
  if (matches.length !== EXPECTED_BOOK_OPEN_PATHS.length) {
    throw new Error(`Unexpected BookOpen path count in ${iconModulePath}: ${matches.length}`);
  }
  return matches;
}

function renderBookOpenGroup(paths, { x, y, scale, stroke = PRIMARY_HEX }) {
  const pathElements = paths
    .map(
      (d) =>
        `    <path d="${d}" fill="none" stroke="${stroke}" stroke-width="${STROKE_WIDTH}" stroke-linecap="round" stroke-linejoin="round" />`,
    )
    .join('\n');
  return `  <g transform="translate(${x}, ${y}) scale(${scale})">\n${pathElements}\n  </g>`;
}

function buildFaviconSvg(paths) {
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">',
    `  <rect width="64" height="64" rx="14" fill="${PAPER_HEX}" />`,
    renderBookOpenGroup(paths, { x: 12, y: 12, scale: 40 / 24 }),
    '</svg>',
    '',
  ].join('\n');
}

function buildAppIconSvg(paths) {
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">',
    `  <rect width="1024" height="1024" fill="${PAPER_HEX}" />`,
    renderBookOpenGroup(paths, { x: 224, y: 224, scale: 24 }),
    '</svg>',
    '',
  ].join('\n');
}

function buildAdaptiveIconSvg(paths) {
  // 24 * 20 = 480px box centered at (272, 272); max diagonal radius ~294px < 338px (66% safe zone)
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">',
    renderBookOpenGroup(paths, { x: 272, y: 272, scale: 20 }),
    '</svg>',
    '',
  ].join('\n');
}

function loadIbmPlexSansSemiBoldDataUri() {
  const ttfPath = path.join(
    ROOT_DIR,
    'mobile/node_modules/@expo-google-fonts/ibm-plex-sans/600SemiBold/IBMPlexSans_600SemiBold.ttf',
  );
  if (!existsSync(ttfPath)) {
    throw new Error(`Missing IBM Plex Sans SemiBold font at ${ttfPath}`);
  }
  const base64 = readFileSync(ttfPath).toString('base64');
  return `data:font/ttf;base64,${base64}`;
}

function buildSplashIconSvg(paths, fontDataUri) {
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">',
    '  <defs>',
    '    <style>',
    '      @font-face {',
    "        font-family: 'IBMPlexSansSemiBold';",
    `        src: url('${fontDataUri}') format('truetype');`,
    '        font-weight: 600;',
    '        font-style: normal;',
    '      }',
    '    </style>',
    '  </defs>',
    renderBookOpenGroup(paths, { x: 344, y: 264, scale: 14 }),
    `  <text x="512" y="704" text-anchor="middle" fill="${PRIMARY_HEX}" font-family="'IBMPlexSansSemiBold', 'IBM Plex Sans', sans-serif" font-size="112" font-weight="600" letter-spacing="-2">Vedok</text>`,
    '</svg>',
    '',
  ].join('\n');
}

// CRC32 table for writing opaque RGB PNG chunks
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makePngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function paethPredictor(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

function convertRgbaPngToOpaqueRgbPng(pngBuffer, bgRgb) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  if (!pngBuffer.subarray(0, 8).equals(signature)) {
    throw new Error('Invalid PNG signature');
  }

  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  const idatChunks = [];

  while (offset < pngBuffer.length) {
    const length = pngBuffer.readUInt32BE(offset);
    const type = pngBuffer.subarray(offset + 4, offset + 8).toString('ascii');
    const data = pngBuffer.subarray(offset + 8, offset + 8 + length);
    offset += 12 + length;

    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
    } else if (type === 'IDAT') {
      idatChunks.push(data);
    } else if (type === 'IEND') {
      break;
    }
  }

  if (bitDepth !== 8 || (colorType !== 6 && colorType !== 2)) {
    throw new Error(`Unsupported PNG format: bitDepth=${bitDepth}, colorType=${colorType}`);
  }
  if (colorType === 2) {
    return pngBuffer;
  }

  const raw = inflateSync(Buffer.concat(idatChunks));
  const bpp = 4;
  const srcStride = width * bpp;
  const dstStride = width * 3 + 1;
  const rgbRaw = Buffer.alloc(height * dstStride);
  const prevRow = Buffer.alloc(srcStride);
  const currRow = Buffer.alloc(srcStride);

  for (let y = 0; y < height; y += 1) {
    const rowStart = y * (srcStride + 1);
    const filter = raw[rowStart];

    for (let i = 0; i < srcStride; i += 1) {
      const x = raw[rowStart + 1 + i];
      const a = i >= bpp ? currRow[i - bpp] : 0;
      const b = prevRow[i];
      const c = i >= bpp ? prevRow[i - bpp] : 0;

      let recon;
      if (filter === 0) recon = x;
      else if (filter === 1) recon = (x + a) & 0xff;
      else if (filter === 2) recon = (x + b) & 0xff;
      else if (filter === 3) recon = (x + ((a + b) >> 1)) & 0xff;
      else if (filter === 4) recon = (x + paethPredictor(a, b, c)) & 0xff;
      else throw new Error(`Unsupported PNG filter ${filter}`);

      currRow[i] = recon;
    }

    const dstOffset = y * dstStride;
    rgbRaw[dstOffset] = 0; // filter None
    for (let px = 0; px < width; px += 1) {
      const si = px * 4;
      const di = dstOffset + 1 + px * 3;
      const alpha = currRow[si + 3];
      if (alpha === 255) {
        rgbRaw[di] = currRow[si];
        rgbRaw[di + 1] = currRow[si + 1];
        rgbRaw[di + 2] = currRow[si + 2];
      } else {
        const a = alpha / 255;
        rgbRaw[di] = Math.round(currRow[si] * a + bgRgb[0] * (1 - a));
        rgbRaw[di + 1] = Math.round(currRow[si + 1] * a + bgRgb[1] * (1 - a));
        rgbRaw[di + 2] = Math.round(currRow[si + 2] * a + bgRgb[2] * (1 - a));
      }
    }

    currRow.copy(prevRow);
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2; // RGB without alpha
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = deflateSync(rgbRaw, { level: 9 });
  return Buffer.concat([
    signature,
    makePngChunk('IHDR', ihdr),
    makePngChunk('IDAT', compressed),
    makePngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function loadPlaywright() {
  const req = createRequire(pathToFileURL(path.join(ROOT_DIR, 'web/package.json')).href);
  return req('playwright');
}

async function renderSvgToPng(page, svgMarkup, { width, height, opaqueBgRgb = null }) {
  await page.setViewportSize({ width, height });
  const html = `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <style>
      html, body {
        margin: 0;
        padding: 0;
        width: ${width}px;
        height: ${height}px;
        overflow: hidden;
        background: transparent;
      }
      svg {
        display: block;
        width: ${width}px;
        height: ${height}px;
      }
    </style>
  </head>
  <body>${svgMarkup}</body>
</html>`;

  await page.setContent(html, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);

  const rawPng = await page.screenshot({
    type: 'png',
    omitBackground: opaqueBgRgb === null,
  });

  return opaqueBgRgb ? convertRgbaPngToOpaqueRgbPng(rawPng, opaqueBgRgb) : rawPng;
}

async function main() {
  const paths = await loadBookOpenPaths();
  const fontDataUri = loadIbmPlexSansSemiBoldDataUri();

  const faviconSvg = buildFaviconSvg(paths);
  const appIconSvg = buildAppIconSvg(paths);
  const adaptiveIconSvg = buildAdaptiveIconSvg(paths);
  const splashIconSvg = buildSplashIconSvg(paths, fontDataUri);

  const webPublicDir = path.join(ROOT_DIR, 'web/public');
  mkdirSync(webPublicDir, { recursive: true });
  const faviconPath = path.join(webPublicDir, 'favicon.svg');
  writeFileSync(faviconPath, faviconSvg, 'utf8');

  const mobileAssetsDir = path.join(ROOT_DIR, 'mobile/assets');
  mkdirSync(mobileAssetsDir, { recursive: true });

  const { chromium } = loadPlaywright();
  const browser = await chromium.launch({ headless: true });

  try {
    const context = await browser.newContext({
      viewport: { width: 1024, height: 1024 },
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();

    const iconPng = await renderSvgToPng(page, appIconSvg, {
      width: 1024,
      height: 1024,
      opaqueBgRgb: [0xf6, 0xf5, 0xf1],
    });
    const adaptivePng = await renderSvgToPng(page, adaptiveIconSvg, {
      width: 1024,
      height: 1024,
      opaqueBgRgb: null,
    });
    const splashPng = await renderSvgToPng(page, splashIconSvg, {
      width: 1024,
      height: 1024,
      opaqueBgRgb: null,
    });

    const outputs = [
      [path.join(mobileAssetsDir, 'icon.png'), iconPng],
      [path.join(mobileAssetsDir, 'adaptive-icon.png'), adaptivePng],
      [path.join(mobileAssetsDir, 'splash-icon.png'), splashPng],
    ];

    for (const [outPath, buf] of outputs) {
      writeFileSync(outPath, buf);
      const digest = createHash('sha256').update(buf).digest('hex').slice(0, 12);
      console.log(`wrote ${path.relative(ROOT_DIR, outPath)} (${buf.length} B, sha256:${digest})`);
    }
    console.log(`wrote ${path.relative(ROOT_DIR, faviconPath)} (${Buffer.byteLength(faviconSvg)} B)`);
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
