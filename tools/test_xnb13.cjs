'use strict';
// 用 xnb@1.3.0 自测能否解析星露谷 1.6 真实 XNB
const fs = require('fs');
const XNB = require('/Users/liushile/.workbuddy/binaries/node/workspace/node_modules/xnb/dist/xnb.cjs');
console.log('XNB 1.3.0 keys:', Object.keys(XNB).join(','));
const CONTENT = '/Users/liushile/StardewContent';
function toAB(buf) { return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength); }

async function tryParse(rel) {
  const p = CONTENT + '/' + rel;
  if (!fs.existsSync(p)) { console.log('  [skip] 不存在: ' + rel); return; }
  const buf = fs.readFileSync(p);
  const u8 = new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
  console.log('\n=== ' + rel + ' === (size=' + buf.length + ' plat=' + String.fromCharCode(u8[3]) + ' ver=' + u8[4] + ' flags=' + u8[5] + ')');
  try {
    const res = await XNB.unpackToContent(buf); // node 分支用 buf.buffer 取底层 ArrayBuffer
    const c = res && res.content ? res.content : res;
    let info = 'type=' + (res && res.type) + ' ctor=' + (c && c.constructor && c.constructor.name);
    if (c) {
      if (typeof c.size === 'number') info += ' blobSize=' + c.size;
      if (c.byteLength) info += ' byteLen=' + c.byteLength;
      if (c.width) info += ' w=' + c.width + ' h=' + c.height;
      if (c.data) info += ' dataLen=' + c.data.length;
    }
    console.log('  OK -> ' + info);
  } catch (e) {
    console.error('  ERR: ' + (e && e.message));
    if (e && e.stack) console.error('  ' + e.stack.split('\n').slice(0, 4).join('\n  '));
  }
}

const files = [
  'TileSheets/crops.xnb',
  'Maps/spring_outdoorsTileSheet.xnb',
  'Maps/springobjects.xnb',
  'TileSheets/furniture.xnb',
  'TileSheets/floors.xnb',
  'TerrainFeatures/grass.xnb',
  'TileSheets/rain.xnb',
  'TileSheets/bushes.xnb',
];
(async () => { for (const f of files) await tryParse(f); })();
