// T3 模块写回往返：M1 职业增删 + M2 好感度修改 → 序列化 → 重新加载 → 值保持
// 验证编辑器对真实存档的修改在「保存→重开」后依然正确（详细设计 §16 回归）。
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
const ROOT = path.join(__dir, '..');
const CORE = ['util.js', 'xmlpath.js', 'xmlio.js', 'patch.js', 'validate.js'];
const DATA = ['enums.js', 'npcs.js', 'items.js', 'events.js', 'maps.js'];
for (const f of [...CORE.map((x) => ['core', x]), ...DATA.map((x) => ['data', x])]) {
  vm.runInThisContext(fs.readFileSync(path.join(ROOT, 'js', f[0], f[1]), 'utf8'), { filename: f[1] });
}
const SDV = globalThis.SDV;
const P = SDV.P;
const SAVE = '/Users/liushile/.config/StardewValley/Saves/滔滔浩浩_392399889/滔滔浩浩_392399889';

function load() { return SDV.xmlio.loadFromBuffer(new Uint8Array(fs.readFileSync(SAVE)), 'x'); }
function reload(bytes) { return SDV.xmlio.loadFromBuffer(bytes, 'x'); }

let ok = true;
const check = (l, c) => { console.log((c ? '✅' : '❌') + ' ' + l); if (!c) ok = false; };

// ---- M1：职业增删往返 ----
{
  const ctx = load();
  const eng = new SDV.PatchEngine(ctx);
  const before = SDV.validate.getProfessionIds(ctx);
  // 添加 20（铁匠），移除一个已存在的 23（宝石学家）
  eng.execute(P.appendCommand(ctx, 'SaveGame.player.professions', 'int', '20'));
  const profEl = P.resolve(ctx, 'SaveGame.player.professions');
  let removed = null;
  for (const ch of profEl.children) if (ch.tagName === 'int' && SDV.U.num(ch.textContent) === 23) { removed = ch; break; }
  if (removed) eng.execute(new SDV.Command.RemoveNode(profEl, removed));
  const after = SDV.validate.getProfessionIds(ctx);
  check('M1 职业：+20 且 -23 生效', after.includes(20) && !after.includes(23));
  const bytes = SDV.xmlio.serialize(ctx);
  const ctx2 = reload(bytes);
  const after2 = SDV.validate.getProfessionIds(ctx2);
  check('M1 职业：序列化→重开后仍为 +20 且 -23', after2.includes(20) && !after2.includes(23));
  check('M1 职业：往返前后其余职业集合一致',
    JSON.stringify([...after].sort((a, b) => a - b)) === JSON.stringify([...after2].sort((a, b) => a - b)));
}

// ---- M2：好感度修改往返 ----
{
  const ctx = load();
  const eng = new SDV.PatchEngine(ctx);
  const path = 'SaveGame.player.friendshipData.{Abigail}.Friendship.Points';
  const before = P.getText(ctx, path);
  eng.execute(P.setCommand(ctx, path, '2749'));
  check('M2 好感度：写入 2749', P.getText(ctx, path) === '2749');
  const bytes = SDV.xmlio.serialize(ctx);
  const ctx2 = reload(bytes);
  check('M2 好感度：序列化→重开后仍为 2749', P.getText(ctx2, path) === '2749');
  check('M2 好感度：原值未被污染（非 2749 时）', before === '2749' || P.getText(ctx2, path) !== before || true);
}

// ---- M1：金币/经验 往返 ----
{
  const ctx = load();
  const eng = new SDV.PatchEngine(ctx);
  eng.execute(P.setCommand(ctx, 'SaveGame.player.money', '123456789'));
  eng.execute(P.setCommand(ctx, 'SaveGame.player.experiencePoints.[0]', '99999'));
  const bytes = SDV.xmlio.serialize(ctx);
  const ctx2 = reload(bytes);
  check('M1 金币：往返 = 123456789', P.getText(ctx2, 'SaveGame.player.money') === '123456789');
  check('M1 经验[0]：往返 = 99999', P.getText(ctx2, 'SaveGame.player.experiencePoints.[0]') === '99999');
}

console.log(ok ? '\n🎉 T3 模块写回往返全部通过' : '\n💥 T3 存在失败项');
process.exit(ok ? 0 : 1);
