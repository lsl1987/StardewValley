/* t5_save_disk.mjs — 复现「改金币 → 序列化 → 落盘」真实链路，证明修改确实进入字节
 * 模拟用户：拖入存档(drag-drop, 无 fileHandle) → 在金币输入框改值 → 触发 change → 保存(序列化)
 * 最后把序列化结果写到 /tmp 并 grep <money> 验证。
 */
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { JSDOM } = require('/Users/liushile/.workbuddy/binaries/node/workspace/node_modules/jsdom');
const SAVE = process.argv[2] || '/Users/liushile/.config/StardewValley/Saves/Money_423842179/Money_423842179';
const __dir = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dir, '..');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf-8');
const dom = new JSDOM(html, { url: 'http://localhost/' });
const { window } = dom;
global.DOMParser = window.DOMParser; global.XMLSerializer = window.XMLSerializer;
global.window = window; global.document = window.document;
global.URL = window.URL;
global.Event = window.Event;
window.URL.createObjectURL = () => 'blob:stub';
window.URL.revokeObjectURL = () => {};
for (const f of ['core/util.js', 'core/xmlpath.js', 'core/xmlio.js', 'core/patch.js', 'core/schema.js', 'core/validate.js',
  'data/enums.js', 'data/npcs.js', 'data/maps.js', 'data/items.js', 'data/events.js',
  'modules/player.js', 'modules/social.js', 'modules/manual.js', 'app.js']) {
  vm.runInThisContext(fs.readFileSync(path.join(ROOT, 'js', f), 'utf8'), { filename: f });
}
const SDV = window.SDV;

// 1) 拖入存档（无 fileHandle）
const buf = fs.readFileSync(SAVE);
const fakeFile = { name: path.basename(SAVE), handle: null, async arrayBuffer() { return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength); } };
await SDV.app.openFile(fakeFile);

// 2) 用户在金币输入框改值 → 触发 change 事件（与真实 UI 完全一致）
const before = SDV.P.getText(SDV.app.api.ctx, 'SaveGame.player.money');
const input = window.document.querySelector('[data-path="SaveGame.player.money"]');
input.value = '98945';
input.dispatchEvent(new window.Event('change', { bubbles: true }));

// 3) 序列化并落盘到 /tmp（模拟「保存」按钮触发的下载内容）
const bytes = SDV.xmlio.serialize(SDV.app.api.ctx);
fs.writeFileSync('/tmp/sdv_save_out_' + path.basename(SAVE), Buffer.from(bytes));
const text = new TextDecoder('utf-8').decode(bytes);

const m = text.match(/<money>(\d+)<\/money>/);
console.log('修改前 money =', before);
console.log('序列化结果中的 <money> =', m ? m[1] : '(未找到)');
const changedInMemory = SDV.P.getText(SDV.app.api.ctx, 'SaveGame.player.money');
console.log('内存中 money =', changedInMemory);

let ok = true;
function check(label, cond) { console.log((cond ? '✅' : '❌') + ' ' + label); if (!cond) ok = false; }
check('内存中已改为 98945', changedInMemory === '98945');
check('序列化字节含 <money>98945</money>', m && m[1] === '98945');
check('序列化字节已不含原值 ' + before, text.indexOf('<money>' + before + '</money>') === -1);
console.log('\n落盘文件: /tmp/sdv_save_out_' + path.basename(SAVE));
console.log(ok ? '🎉 证明：金币修改确实进入了保存文件' : '💥 修改未进入文件（存在真实 bug）');
process.exit(ok ? 0 : 1);
