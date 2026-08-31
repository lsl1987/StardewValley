'use strict';
const fs = require('fs');
const path = require('path');

const XNB_vendored = require('/Users/liushile/WorkBuddy/2026-08-30-11-00-54/sdv_save_analysis/sdv-save-editor/js/lib/xnb.es5.min.js');
const XNB_cjs = require('/Users/liushile/.workbuddy/binaries/node/workspace/node_modules/xnb/dist/xnb.cjs');
const CONTENT = '/Users/liushile/StardewContent';

const WANTED = [
  'Maps/spring_outdoorsTileSheet.xnb',
  'Maps/summer_outdoorsTileSheet.xnb',
  'Maps/fall_outdoorsTileSheet.xnb',
  'Maps/winter_outdoorsTileSheet.xnb',
  'TileSheets/crops.xnb',
  'TerrainFeatures/tree1_spring.xnb',
  'TerrainFeatures/tree1_summer.xnb',
  'TerrainFeatures/tree1_fall.xnb',
  'TerrainFeatures/tree1_winter.xnb',
  'TileSheets/fruitTrees.xnb',
  'Maps/springobjects.xnb',
  'LooseSprites/Fence1.xnb',
  'LooseSprites/Fence2.xnb',
  'LooseSprites/Fence3.xnb',
  'LooseSprites/Fence5.xnb',
  'TerrainFeatures/grass.xnb',
  'TerrainFeatures/hoeDirt.xnb',
  'TileSheets/Floors.xnb',
  'TileSheets/furniture.xnb',
  'TileSheets/tools.xnb',
  'Buildings/Barn.xnb',
  'Buildings/Greenhouse.xnb',
  'Buildings/Mill.xnb',
  'Buildings/Gold Clock.xnb',
];

function cleanAB(fp) {
  const buf = fs.readFileSync(fp);
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
}
function pngSize(blob) {
  return blob.arrayBuffer().then((ab) => ({ w: new DataView(ab).getUint32(16, false), h: new DataView(ab).getUint32(20, false), bytes: ab.byteLength }));
}
async function tryOne(XNB, ab, name) {
  // node 分支走 file.buffer；构造一个带干净 buffer 的伪 File
  const file = { buffer: ab, name };
  const res = await XNB.unpackToContent(file);
  const c = res && res.content;
  if (!c) throw new Error('空 content type=' + (res && res.type));
  const s = await pngSize(c);
  return s.w + 'x' + s.h + ' bytes=' + s.bytes + ' type=' + c.type;
}

(async () => {
  let vOk = 0, cOk = 0, n = 0;
  for (const rel of WANTED) {
    const fp = path.join(CONTENT, rel);
    if (!fs.existsSync(fp)) { console.log('[skip] 不存在: ' + rel); continue; }
    n++;
    const ab = cleanAB(fp);
    let vMsg, cMsg;
    try { vMsg = await tryOne(XNB_vendored, ab, path.basename(rel)); vOk++; }
    catch (e) { vMsg = 'ERR ' + (e.message || String(e)).split('\n')[0]; }
    try { cMsg = await tryOne(XNB_cjs, ab, path.basename(rel)); cOk++; }
    catch (e) { cMsg = 'ERR ' + (e.message || String(e)).split('\n')[0]; }
    const same = vMsg === cMsg || (vMsg.startsWith('ERR') === cMsg.startsWith('ERR'));
    console.log((same ? '[==] ' : '[DIFF]') + ' ' + rel + '\n        vendored: ' + vMsg + '\n        cjs     : ' + cMsg);
  }
  console.log('\n==== vendored OK=' + vOk + '/' + n + '  cjs OK=' + cOk + '/' + n + ' ====');
})();
