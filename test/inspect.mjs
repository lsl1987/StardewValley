// 探查真实存档中待编辑字段的 XML 结构（供模块开发确定 Path DSL）
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { JSDOM } = require('/Users/liushile/.workbuddy/binaries/node/workspace/node_modules/jsdom');
const { DOMParser, XMLSerializer } = new JSDOM('').window;
global.DOMParser = DOMParser; global.XMLSerializer = XMLSerializer; global.window = globalThis;

const __dir = path.dirname(fileURLToPath(import.meta.url));
for (const f of ['util.js', 'xmlpath.js', 'xmlio.js', 'patch.js']) {
  vm.runInThisContext(fs.readFileSync(path.join(__dir, '..', 'js', 'core', f), 'utf8'), { filename: f });
}
const SDV = globalThis.SDV;
const ctx = SDV.xmlio.loadFromBuffer(new Uint8Array(fs.readFileSync('/Users/liushile/.config/StardewValley/Saves/Money_423842179/Money_423842179')), 'x');
const P = SDV.P;
const ser = (el) => new XMLSerializer().serializeToString(el);

function show(label, el, cap = 600) {
  if (!el) { console.log(`\n### ${label}\n  (null)`); return; }
  const s = ser(el);
  console.log(`\n### ${label}\n${s.length > cap ? s.slice(0, cap) + ' …[截斷]' : s}`);
}

console.log('=== 技能/经验 ===');
['farmingLevel','miningLevel','foragingLevel','fishingLevel','combatLevel'].forEach((k)=>
  console.log('  player.'+k+' =', P.getText(ctx,'SaveGame.player.'+k)));

show('experiencePoints', P.resolve(ctx,'SaveGame.player.experiencePoints'));

console.log('\n=== professions（列表？字典？）===');
const prof = P.resolve(ctx, 'SaveGame.player.professions');
show('professions', prof, 400);

console.log('\n=== friendshipData 键列表 ===');
const keys = P.listKeys(ctx, 'SaveGame.player.friendshipData');
console.log('  共', keys.length, '位：', keys.join(', '));
show('friendshipData 第一条（Abigail 若存在）',
  keys.includes('Abigail') ? P.resolve(ctx,'SaveGame.player.friendshipData.{Abigail}') : (keys[0] ? P.resolve(ctx,`SaveGame.player.friendshipData.{${keys[0]}}`) : null), 500);

console.log('\n=== 玩家外观 hair/skin/dress 等 ===');
['hair','skin','skinId','hairColor','shirt','pantsColor','shoeColor','hat','accessory','facialHair','dirty'].forEach((k)=>{
  const v = P.getText(ctx,'SaveGame.player.'+k);
  if (v) console.log('  player.'+k+' =', v);
});

console.log('\n=== inventory 结构 ===');
const inv = P.resolve(ctx,'SaveGame.player.items');
if (inv) {
  console.log('  items 子元素数 =', inv.children.length);
  // 第一个 item 的结构
  show('第一个物品', inv.children[0], 500);
} else { console.log('  (player.items 不存在)'); }
