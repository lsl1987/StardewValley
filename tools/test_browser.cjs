'use strict';
const fs = require('fs');
const path = require('path');

// 模拟浏览器：定义 window/self，让 UMD 走浏览器分支（file.arrayBuffer()）
global.self = global;
global.window = global;
require('/Users/liushile/WorkBuddy/2026-08-30-11-00-54/sdv_save_analysis/sdv-save-editor/js/lib/xnb.es5.min.js');
const XNB = global.XNB;
if (!XNB || !XNB.unpackToContent) { console.error('FAIL: 浏览器构建未暴露 XNB.unpackToContent'); process.exit(2); }
console.log('浏览器构建暴露 XNB，方法:', Object.keys(XNB).filter(k => typeof XNB[k] === 'function').join(', '));

const CONTENT = '/Users/liushile/StardewContent';
const WANTED = [
  'Maps/spring_outdoorsTileSheet.xnb','Maps/summer_outdoorsTileSheet.xnb','Maps/fall_outdoorsTileSheet.xnb','Maps/winter_outdoorsTileSheet.xnb',
  'TileSheets/crops.xnb',
  'TerrainFeatures/tree1_spring.xnb','TerrainFeatures/tree1_summer.xnb','TerrainFeatures/tree1_fall.xnb','TerrainFeatures/tree1_winter.xnb',
  'TileSheets/fruitTrees.xnb',
  'Maps/springobjects.xnb',
  'LooseSprites/Fence1.xnb','LooseSprites/Fence2.xnb','LooseSprites/Fence3.xnb','LooseSprites/Fence5.xnb',
  'TerrainFeatures/grass.xnb','TerrainFeatures/hoeDirt.xnb',
  'TileSheets/Floors.xnb','TileSheets/furniture.xnb','TileSheets/tools.xnb',
  'Buildings/Barn.xnb','Buildings/Greenhouse.xnb','Buildings/Mill.xnb','Buildings/Gold Clock.xnb',
];
function cleanAB(fp){ const b=fs.readFileSync(fp); return b.buffer.slice(b.byteOffset, b.byteOffset+b.byteLength); }
function pngSize(blob){ return blob.arrayBuffer().then(ab=>({w:new DataView(ab).getUint32(16,false),h:new DataView(ab).getUint32(20,false),bytes:ab.byteLength})); }

(async()=>{
  let ok=0, fail=0;
  for(const rel of WANTED){
    const fp=path.join(CONTENT,rel);
    if(!fs.existsSync(fp)){ console.log('[skip] 不存在: '+rel); continue; }
    const ab=cleanAB(fp);
    const file={ name: path.basename(rel), arrayBuffer: ()=>Promise.resolve(ab) }; // 浏览器 File 形态
    try{
      const res=await XNB.unpackToContent(file);
      const c=res&&res.content;
      if(!c) throw new Error('空 content type='+(res&&res.type));
      const s=await pngSize(c);
      console.log('[OK]   '+rel+'  ->  '+s.w+'x'+s.h+'  bytes='+s.bytes+'  type='+c.type);
      ok++;
    }catch(e){
      console.log('[FAIL] '+rel+'  ->  '+(e&&e.message?e.message:String(e)).split('\n')[0]);
      fail++;
    }
  }
  console.log('\n==== 浏览器构建自测: OK='+ok+'  FAIL='+fail+' ====');
  process.exit(fail>0?1:0);
})();
