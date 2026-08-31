import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import path from 'node:path';
const require = createRequire(import.meta.url);
const { JSDOM } = require('/Users/liushile/.workbuddy/binaries/node/workspace/node_modules/jsdom');
const dom = new JSDOM('');
global.DOMParser = dom.window.DOMParser; global.XMLSerializer = dom.window.XMLSerializer; global.window = globalThis;
// jsdom 的 children 返回 HTMLCollection / NodeList，没有 slice/map，脚本按数组使用 children，这里做个最小 polyfill
for (const Ctor of [dom.window.HTMLCollection, dom.window.NodeList]) {
  if (!Ctor) continue;
  if (!Ctor.prototype.slice) Ctor.prototype.slice = function(a,b){ return Array.from(this).slice(a,b); };
  if (!Ctor.prototype.map) Ctor.prototype.map = function(fn){ return Array.from(this).map(fn); };
}
const ROOT = '/Users/liushile/WorkBuddy/2026-08-30-11-00-54/sdv_save_analysis/sdv-save-editor';
const coreFiles = ['util.js', 'xmlpath.js', 'xmlio.js', 'patch.js', 'validate.js'];
const dataFiles = ['enums.js', 'npcs.js', 'maps.js', 'items.js', 'events.js'];
for (const f of coreFiles) {
  vm.runInThisContext(fs.readFileSync(path.join(ROOT, 'js', 'core', f), 'utf8'), { filename: f });
}
for (const f of dataFiles) {
  vm.runInThisContext(fs.readFileSync(path.join(ROOT, 'js', 'data', f), 'utf8'), { filename: f });
}

const SDV = globalThis.SDV;
const P = SDV.P;
const SAVE = '/Users/liushile/.config/StardewValley/Saves/滔滔浩浩_392399889/滔滔浩浩_392399889';
const ctx = SDV.xmlio.loadFromBuffer(new Uint8Array(fs.readFileSync(SAVE)), 'x');
const c = ctx.doc;

function tag(x){ return x? x.tagName : '(null)'; }
function peek(el, n=240){ return el? (el.outerHTML||el.textContent||'').slice(0,n) : '(null)'; }

console.log('\n========== A. EVENTS / QUESTS ==========');
console.log('player.eventsSeen 存在?', !!P.resolve(ctx,'SaveGame.player.eventsSeen'), ' 项数:', (P.resolve(ctx,'SaveGame.player.eventsSeen')||{children:[]}).children.length);
const es = P.resolve(ctx,'SaveGame.player.eventsSeen');
if (es) console.log('  前10个 event id:', es.children.slice(0,10).map(x=>x.textContent.trim()).join(','));
console.log('player.completedQuests:', tag(P.resolve(ctx,'SaveGame.player.completedQuests')), '项数:', (P.resolve(ctx,'SaveGame.player.completedQuests')||{children:[]}).children.length);
function findLocByName(name){ for (const l of P.resolve(ctx,'SaveGame.locations').children) if (P.childText(l,'name')===name) return l; return null; }
// bundles: 在本存档(1.6)中位于 CommunityCenter 地点，player.bundles 不存在
let bundlesEl = P.resolve(ctx,'SaveGame.player.bundles'); let bundlesWhere='player.bundles';
if (!bundlesEl) { const cc=findLocByName('CommunityCenter'); bundlesEl = cc? P.child(cc,'bundles'):null; if(bundlesEl) bundlesWhere='locations.CommunityCenter.bundles'; }
console.log('player.bundles 存在?', !!P.resolve(ctx,'SaveGame.player.bundles'), ' 实际 bundles 位置:', bundlesWhere, ' 存在?', !!bundlesEl);
const b = bundlesEl;
if (b) { console.log('  bundles 子节点tag:', b.children.slice(0,3).map(tag).join(','), ' 共', b.children.length); const it=b.children[0]; if(it){console.log('  bundle[0] 结构:', peek(it,300));} }
// specialOrders: 在本存档中位于 SaveGame 顶层，player.specialOrders 不存在
let soEl = P.resolve(ctx,'SaveGame.player.specialOrders'); let soWhere='player.specialOrders';
if (!soEl) { soEl = P.resolve(ctx,'SaveGame.specialOrders'); if(soEl) soWhere='SaveGame.specialOrders'; }
console.log('player.specialOrders 存在?', !!P.resolve(ctx,'SaveGame.player.specialOrders'), ' 实际位置:', soWhere, ' 存在?', !!soEl);
const so = soEl;
if (so) { console.log('  specialOrders 项数:', so.children.length, ' 项tag:', so.children.slice(0,3).map(tag).join(',')); const it=so.children[0]; if(it) console.log('  SO[0]:', peek(it,400)); }
console.log('player.secretNotesSeen 项数:', (P.resolve(ctx,'SaveGame.player.secretNotesSeen')||{children:[]}).children.length);
console.log('player.mailbox 项数:', (P.resolve(ctx,'SaveGame.player.mailbox')||{children:[]}).children.length);
console.log('player.milestones 项数:', (P.resolve(ctx,'SaveGame.player.milestones')||{children:[]}).children.length);
console.log('player.craftingRecipes 项数:', P.listKeys(ctx,'SaveGame.player.craftingRecipes').length);
console.log('player.cookingRecipes 项数:', P.listKeys(ctx,'SaveGame.player.cookingRecipes').length);
console.log('player.acceptedSpecialOrderTypes:', peek(P.resolve(ctx,'SaveGame.player.acceptedSpecialOrderTypes'),200));

console.log('\n========== B. LOCATIONS ==========');
const locs = P.resolve(ctx,'SaveGame.locations');
console.log('locations 项数:', locs.children.length);
const locNames = [];
for (const l of locs.children) {
  const nm = P.childText(l,'name');
  locNames.push(nm || (l.getAttribute('xsi:type')||''));
}
console.log('  地点列表:', locNames.join(', '));

function findLoc(name){
  for (const l of locs.children) if (P.childText(l,'name')===name) return l;
  return null;
}
const farm = findLoc('Farm');
console.log('\n--- FARM 地点 ---');
if (farm) {
  console.log('  xsi:type:', farm.getAttribute('xsi:type'));
  console.log('  Farm 子元素tags:', farm.children.map(tag).join(','));
  const obj = P.child(farm,'objects');
  const tf = P.child(farm,'terrainFeatures');
  const bld = P.child(farm,'buildings');
  const rc = P.child(farm,'resourceClumps');
  const ltf = P.child(farm,'largeTerrainFeatures');
  console.log('  objects 项数:', obj? obj.children.length:'(无)', ' 键示例:', obj? obj.children.slice(0,3).map(it=>{const k=P.child(P.child(it,'key'),'Vector2'); return k?`(${P.childText(k,'X')},${P.childText(k,'Y')})`:'?';}).join(','):'');
  if (obj && obj.children[0]) console.log('    object[0] 值结构:', peek(P.child(obj.children[0],'value'),300));
  console.log('  terrainFeatures 项数:', tf? tf.children.length:'(无)');
  if (tf && tf.children[0]) console.log('    tf[0] 值结构:', peek(P.child(tf.children[0],'value'),260));
  console.log('  buildings 项数:', bld? bld.children.length:'(无)', ' 类型:', bld? bld.children.map(x=>x.getAttribute('xsi:type')||P.childText(x,'buildingType')||'?').join(','):'');
  if (bld && bld.children[0]) { const b0=bld.children[0]; console.log('    building[0] tags:', b0.children.map(tag).join(',')); console.log('    building[0] buildingType:', P.childText(b0,'buildingType'),' tileX:',P.childText(b0,'tileX'),' tileY:',P.childText(b0,'tileY'),' tilesWide:',P.childText(b0,'tilesWide'),' tilesHigh:',P.childText(b0,'tilesHigh')); }
  console.log('  resourceClumps 项数:', rc? rc.children.length:'(无)');
  console.log('  largeTerrainFeatures 项数:', ltf? ltf.children.length:'(无)');
  console.log('  waterColor:', peek(P.child(farm,'waterColor'),120));
}

console.log('\n--- FARMHOUSE 地点 ---');
const fh = findLoc('FarmHouse');
if (fh) {
  console.log('  xsi:type:', fh.getAttribute('xsi:type'));
  console.log('  FarmHouse 子元素tags:', fh.children.map(tag).join(','));
  console.log('  furniture 项数:', (P.child(fh,'furniture')||{children:[]}).children.length);
  const fur = P.child(fh,'furniture');
  if (fur && fur.children[0]) { const f0=fur.children[0]; console.log('    furniture[0] tags:', f0.children.map(tag).join(',')); console.log('    furniture[0] xsi:type:', f0.getAttribute('xsi:type'),' tileLocation:', peek(P.child(f0,'tileLocation'),120),' whichCanBePlacedIn'),''; }
  console.log('  wallsAndFloors 项数:', (P.child(fh,'wallsAndFloors')||{children:[]}).children.length);
  const wf = P.child(fh,'wallsAndFloors');
  if (wf && wf.children[0]) console.log('    wall/floor[0]:', peek(wf.children[0],200));
  console.log('  fridge:', peek(P.child(fh,'fridge'),150));
} else {
  console.log('  (未直接找到 name=FarmHouse 的地点；可能在 Buildings 的 indoors)');
}

// Buildings of type FarmHouse / cabin -> indoors
console.log('\n--- BUILDINGS (类型 FarmHouse/cabin) 的 indoors ---');
if (farm) {
  const bld = P.child(farm,'buildings');
  if (bld) for (const b of bld.children) {
    const bt = P.childText(b,'buildingType');
    const indoors = P.child(b,'indoors');
    if (bt && (bt.toLowerCase()==='farmhouse' || bt.toLowerCase()==='cabin')) {
      console.log('  building', bt, ' tileX/Y:', P.childText(b,'tileX'), P.childText(b,'tileY'));
      if (indoors) { console.log('    indoors xsi:type:', indoors.getAttribute('xsi:type'), ' name:', P.childText(indoors,'name')); console.log('    indoors 子tags:', indoors.children.map(tag).join(',')); console.log('    indoors furniture 项数:', (P.child(indoors,'furniture')||{children:[]}).children.length); console.log('    indoors wallsAndFloors 项数:', (P.child(indoors,'wallsAndFloors')||{children:[]}).children.length); }
      else console.log('    (该 building 无 indoors 子节点；室内内容在独立 FarmHouse 地点中)');
    }
  }
}
console.log('\nDONE');
