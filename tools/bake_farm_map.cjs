/*
 * bake_farm_map.cjs — 把原生 Farm.tBIN 地图烘焙成整张 PNG 背景/前景。
 *
 * 参照 stardew-valley-designer 的做法：游戏地图的“静态结构”（地面、水域、
 * 山体、原生道路、树冠/崖壁遮挡）不应当在运行时逐 tile 重拼，而应在离线阶段
 * 用真实 tilesheet 烘焙成两张整图（bg/fg），运行时直接铺底 + 叠加存档实体。
 *
 * 用法：
 *   node tools/bake_farm_map.cjs <Content目录> <输出目录>
 */
'use strict';

const fs = require('fs');
const path = require('path');
const PNG_MODULE = '/Users/liushile/.workbuddy/binaries/node/workspace/node_modules/pngjs';
const { PNG } = require(PNG_MODULE);

const ROOT = path.resolve(__dirname, '..');
global.window = global;
require(path.join(ROOT, 'js/data/tbin.js'));
const XNB = require('/Users/liushile/.workbuddy/binaries/node/workspace/node_modules/xnb/dist/xnb.cjs');

const CONTENT = process.argv[2] || '/Users/liushile/StardewContent';
const OUT_DIR = process.argv[3] || path.join(ROOT, 'assets/layouts');

const FARM_NAMES = ['standard', 'riverland', 'forest', 'hill-top', 'wilderness', 'four-corners', 'meadowlands'];
const FARM_XNBS = [
  'Maps/Farm.xnb', 'Maps/Farm_Fishing.xnb', 'Maps/Farm_Foraging.xnb',
  'Maps/Farm_Mining.xnb', 'Maps/Farm_Combat.xnb', 'Maps/Farm_FourCorners.xnb',
  'Maps/Farm_Ranching.xnb',
];
const SEASONS = ['spring', 'summer', 'fall', 'winter'];

function cleanAB(fp) {
  const b = fs.readFileSync(fp);
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
}

async function unpack(rel) {
  const fp = path.join(CONTENT, rel);
  const ab = cleanAB(fp);
  const file = { name: path.basename(rel), arrayBuffer: () => Promise.resolve(ab) };
  const res = await XNB.unpackToContent(file);
  if (res.type === 'TBin') {
    return { type: 'TBin', map: global.SDV.tbin.parse(await res.content.arrayBuffer()) };
  }
  const buf = Buffer.from(await res.content.arrayBuffer());
  return { type: 'PNG', png: PNG.sync.read(buf) };
}

function sheetRelFor(imageSource, season) {
  const base = String(imageSource || '').replace(/\\/g, '/').replace(/^.*\//, '').replace(/\.xnb$/i, '');
  if (base === 'spring_outdoorsTileSheet') return `Maps/${season}_outdoorsTileSheet.xnb`;
  if (base === 'spring_outdoorTileSheet_extra') return `Maps/${season}_outdoorTileSheet_extra.xnb`;
  if (base === 'spring_outdoorsTileSheet2') return `Maps/${season}_outdoorsTileSheet2.xnb`;
  return `Maps/${base}.xnb`;
}

function blit(srcPng, srcSheet, index, dst, dx, dy) {
  const tileSize = srcSheet.tileSize.w || 16;
  const cols = srcSheet.sheetSize.w || 1;
  const col = index % cols, row = Math.floor(index / cols);
  const sx = (srcSheet.margin.w || 0) + col * (tileSize + (srcSheet.spacing.w || 0));
  const sy = (srcSheet.margin.h || 0) + row * (tileSize + (srcSheet.spacing.h || 0));
  for (let py = 0; py < tileSize; py++) {
    for (let px = 0; px < tileSize; px++) {
      const si = ((sy + py) * srcPng.width + (sx + px)) * 4;
      const di = ((dy + py) * dst.width + (dx + px)) * 4;
      // source-over 合成：上层透明瓦片要透出下层 Back，而不是把下层像素抹成透明。
      const sa = srcPng.data[si + 3] / 255;
      const da = dst.data[di + 3] / 255;
      const oa = sa + da * (1 - sa);
      if (oa <= 0) {
        dst.data[di] = dst.data[di + 1] = dst.data[di + 2] = dst.data[di + 3] = 0;
        continue;
      }
      const inv = 1 / oa;
      dst.data[di] = Math.round((srcPng.data[si] * sa + dst.data[di] * da * (1 - sa)) * inv);
      dst.data[di + 1] = Math.round((srcPng.data[si + 1] * sa + dst.data[di + 1] * da * (1 - sa)) * inv);
      dst.data[di + 2] = Math.round((srcPng.data[si + 2] * sa + dst.data[di + 2] * da * (1 - sa)) * inv);
      dst.data[di + 3] = Math.round(oa * 255);
    }
  }
}

async function bakeFarm(farmRel, season) {
  const farm = await unpack(farmRel);
  const map = farm.map;
  const tileSize = 16;
  const W = map.width * tileSize, H = map.height * tileSize;

  const sheets = new Map();
  for (const s of map.sheets) {
    const rel = sheetRelFor(s.imageSource, season);
    if (!sheets.has(rel)) {
      const got = await unpack(rel);
      sheets.set(rel, { rel, png: got.png, sheet: s });
    }
  }

  const bg = new PNG({ width: W, height: H });
  const fg = new PNG({ width: W, height: H });

  const BG_LAYERS = new Set(['Back', 'Buildings', 'Paths']);
  const FG_LAYERS = new Set(['Front', 'AlwaysFront', 'AlwaysFront2']);

  for (const layer of map.layers) {
    if (!layer.visible) continue;
    const target = BG_LAYERS.has(layer.id) ? bg : FG_LAYERS.has(layer.id) ? fg : null;
    if (!target) continue;
    for (let y = 0; y < layer.size.h; y++) {
      for (let x = 0; x < layer.size.w; x++) {
        const t = layer.tiles[y][x];
        if (!t || !t.sheet) continue;
        const frame = t.animated && t.frames && t.frames[0] ? t.frames[0] : t;
        const rel = sheetRelFor(frame.sheet.imageSource, season);
        const entry = sheets.get(rel);
        if (!entry) continue;
        blit(entry.png, entry.sheet, frame.index, target, x * tileSize, y * tileSize);
      }
    }
  }

  return { bg, fg, W, H };
}

(async () => {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  let count = 0;
  for (let f = 0; f < FARM_XNBS.length; f++) {
    const name = FARM_NAMES[f];
    const fp = path.join(CONTENT, FARM_XNBS[f]);
    if (!fs.existsSync(fp)) { console.log('[skip]', FARM_XNBS[f]); continue; }
    for (const season of SEASONS) {
      try {
        const { bg, fg, W, H } = await bakeFarm(FARM_XNBS[f], season);
        fs.writeFileSync(path.join(OUT_DIR, `farm-${name}-${season}-bg.png`), PNG.sync.write(bg));
        fs.writeFileSync(path.join(OUT_DIR, `farm-${name}-${season}-fg.png`), PNG.sync.write(fg));
        console.log(`[OK] farm-${name}-${season} ${W}x${H}`);
        count++;
      } catch (e) {
        console.log('[FAIL]', `farm-${name}-${season}`, String(e.message || e).split('\n')[0]);
      }
    }
  }
  console.log(`\n烘焙完成：${count} 张，输出目录 ${OUT_DIR}`);
})();
