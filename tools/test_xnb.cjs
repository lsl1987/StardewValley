'use strict';
// 用本机真实 Content 自测 xnb.js 解析（同步加载 + await 调用），定位根因
const fs = require('fs');
const libDir = '/Users/liushile/WorkBuddy/2026-08-30-11-00-54/sdv_save_analysis/sdv-save-editor/js/lib';
const CONTENT = '/Users/liushile/StardewContent';
const XNB = require(libDir + '/xnb.es5.min.js');
if (!XNB || !XNB.unpackToContent) { console.error('XNB 加载失败, typeof=', typeof XNB); process.exit(2); }
console.log('XNB loaded. keys=', Object.keys(XNB).join(','));

function toAB(buf) { return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength); }

async function tryParse(rel) {
  const p = CONTENT + '/' + rel;
  if (!fs.existsSync(p)) { console.log('  [skip] 不存在: ' + rel); return; }
  const buf = fs.readFileSync(p);
  const u8 = new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
  console.log('\n=== ' + rel + ' ===  (size=' + buf.length + ' plat=' + String.fromCharCode(u8[3]) + ' ver=' + u8[4] + ' flags=' + u8[5] + ')');
  try {
    const res = await XNB.unpackToContent(toAB(buf));
    const c = res && res.content ? res.content : res;
    console.log('  OK -> type=' + (res && res.type) + ' w=' + (c && c.width) + ' h=' + (c && c.height) + ' dataLen=' + (c && c.data ? c.data.length : (c && c.byteLength)));
  } catch (e) {
    console.error('  ERR: ' + (e && e.message));
    if (e && e.stack) console.error('  ' + e.stack.split('\n').slice(0, 5).join('\n  '));
  }
}

const files = [
  'TileSheets/crops.xnb',
  'Maps/spring_outdoorsTileSheet.xnb',
  'Maps/summer_outdoorsTileSheet.xnb',
  'Maps/springobjects.xnb',
  'TileSheets/floors.xnb',
  'TileSheets/furniture.xnb',
  'TerrainFeatures/grass.xnb',
  'TileSheets/rain.xnb',
  'TileSheets/bushes.xnb',
];
(async () => {
  for (const f of files) await tryParse(f);
})();
