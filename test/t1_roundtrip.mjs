// T1 往返一致性测试：load → serialize → 与原始文件字节级比对
// 运行：node test/t1_roundtrip.mjs
import fs from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { JSDOM } = require('/Users/liushile/.workbuddy/binaries/node/workspace/node_modules/jsdom');

const __dir = path.dirname(fileURLToPath(import.meta.url));
const SAVES = [
  { name: 'Money_423842179', path: '/Users/liushile/.config/StardewValley/Saves/Money_423842179/Money_423842179' },
  { name: '滔滔浩浩_392399889', path: '/Users/liushile/.config/StardewValley/Saves/滔滔浩浩_392399889/滔滔浩浩_392399889' },
];

const dom = new JSDOM('');
global.DOMParser = dom.window.DOMParser;
global.XMLSerializer = dom.window.XMLSerializer;
global.window = globalThis;

for (const f of ['util.js', 'xmlpath.js', 'xmlio.js', 'patch.js']) {
  const code = fs.readFileSync(path.join(__dir, '..', 'js', 'core', f), 'utf8');
  vm.runInThisContext(code, { filename: f });
}
const SDV = globalThis.SDV;

let allOk = true;
for (const s of SAVES) {
  const orig = new Uint8Array(fs.readFileSync(s.path));
  const ctx = SDV.xmlio.loadFromBuffer(orig, s.name);
  const out = SDV.xmlio.serialize(ctx);
  console.log(`[${s.name}] 原始 ${orig.length} / 序列化 ${out.length}`);
  const off = SDV.U.diffOffset(orig, out);
  if (off === -1) console.log(`✅ T1 通过（${s.name} 字节级一致）`);
  else { console.log(`❌ T1 失败（${s.name} 偏移 ${off}）`); allOk = false; }
}

// ---- T2：在「开发基准存档」上改一个字段 → 保存 → 重新加载 → 值正确 → 撤销恢复 ----
const DEV = SAVES[1].path;
const ctx = SDV.xmlio.loadFromBuffer(new Uint8Array(fs.readFileSync(DEV)), SAVES[1].name);
const origMoney = SDV.P.getText(ctx, 'SaveGame.player.money');
const engine = new SDV.PatchEngine(ctx);
engine.execute(SDV.P.setCommand(ctx, 'SaveGame.player.money', '999999'));
const ctx2 = SDV.xmlio.loadFromBuffer(SDV.xmlio.serialize(ctx), SAVES[1].name);
const money = SDV.P.getText(ctx2, 'SaveGame.player.money');
console.log('T2 修改 money → 重新加载读回 =', money, money === '999999' ? '✅' : '❌');
if (money !== '999999') allOk = false;
engine.undo();
const money3 = SDV.P.getText(SDV.xmlio.loadFromBuffer(SDV.xmlio.serialize(ctx), SAVES[1].name), 'SaveGame.player.money');
console.log('T2 撤销后 money =', money3, money3 === origMoney ? `✅（恢复为 ${origMoney}）` : `❌（期望 ${origMoney}）`);
if (money3 !== origMoney) allOk = false;

process.exit(allOk ? 0 : 1);
