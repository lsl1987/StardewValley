// Q7 游戏数据导入回归：用最小 1.6 片段验证 parseGameData 的三个关键点：
//  1) 复合键 "StardewValley.Object, (BC)668" 还原为数字 ID 668（可被存档 itemId 检索）；
//  2) Content/Strings 的中文 DisplayNames 按原始键注入（松露 / 宝箱）；
//  3) Strings 文件不被视为数据表二次解析（导入条数准确，无 "DisplayNames" 脏条目）。
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import path from 'node:path';
const require = createRequire(import.meta.url);
const { JSDOM } = require('/Users/liushile/.workbuddy/binaries/node/workspace/node_modules/jsdom');
const dom = new JSDOM('');
global.DOMParser = dom.window.DOMParser; global.XMLSerializer = dom.window.XMLSerializer; global.window = globalThis;
const ROOT = '/Users/liushile/WorkBuddy/2026-08-30-11-00-54/sdv_save_analysis/sdv-save-editor';
for (const f of ['util.js', 'xmlpath.js', 'xmlio.js', 'patch.js', 'validate.js']) {
  vm.runInThisContext(fs.readFileSync(path.join(ROOT, 'js', 'core', f), 'utf8'), { filename: f });
}
for (const f of ['enums.js', 'npcs.js', 'maps.js', 'items.js', 'events.js', 'import.js']) {
  vm.runInThisContext(fs.readFileSync(path.join(ROOT, 'js', 'data', f), 'utf8'), { filename: f });
}
const SDV = globalThis.SDV;
let ok = true;
const check = (label, cond) => { console.log((cond ? '✅' : '❌') + ' ' + label); if (!cond) ok = false; };

const objects = JSON.stringify({ Entries: {
  '430': { Name: 'Truffle', Price: 625, Category: -26 },
  'StardewValley.Object, (BC)668': { Name: 'Chest', Price: 0 },
} });
const strings = JSON.stringify({ DisplayNames: { '430': '松露', 'StardewValley.Object, (BC)668': '宝箱' } });
const files = [
  { name: 'Content/Data/Objects.json', text: objects },
  { name: 'Content/Strings/Objects.json', text: strings },
];

const n = SDV.parseGameData(files);
check('Q7 导入条数=2（Strings 不被当数据表二次解析）', n === 2);

const tr = SDV.itemIndex.get('430');
check('Q7 数字键 430 可被 itemId 检索', !!tr);
check('Q7 430 中文名=松露', tr && tr.zh === '松露');
check('Q7 430 英文= T ru  ffle（base Data DisplayName）', tr && tr.en === 'Truffle');
check('Q7 430 价格=625', tr && tr.price === 625);

const ch = SDV.itemIndex.get('668');
check('Q7 复合键 (BC)668 还原为数字 ID 668 可检索', !!ch);
check('Q7 668 中文名=宝箱', ch && ch.zh === '宝箱');
check('Q7 668 英文= Chest', ch && ch.en === 'Chest');
check('Q7 668 条目 id 为数字字符串 "668"', ch && ch.id === '668');

const dirty = SDV.items.find((it) => it.id === 'DisplayNames' || it.en === 'DisplayNames');
check('Q7 无 "DisplayNames" 脏条目', !dirty);

console.log(ok ? '\n🎉 T7 全部通过' : '\n💥 T7 存在失败项');
process.exit(ok ? 0 : 1);
