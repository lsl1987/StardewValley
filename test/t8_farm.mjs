// M4 农场模块回归：jsdom 下渲染不崩溃（修复 HTMLCollection.forEach 空白 bug）、
// 建筑编辑、批量浇水/成熟（PatchEngine 可不崩溃且记录改动）、放置物品路径不崩溃。
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { JSDOM } = require('/Users/liushile/.workbuddy/binaries/node/workspace/node_modules/jsdom');

const __dir = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dir, '..');
const SAVE = '/Users/liushile/.config/StardewValley/Saves/滔滔浩浩_392399889/滔滔浩浩_392399889';

const dom = await JSDOM.fromFile(path.join(ROOT, 'index.html'), {
  runScripts: 'dangerously', resources: 'usable', pretendToBeVisual: true,
  url: 'file://' + ROOT + '/index.html',
});
const { window } = dom;
await new Promise((res) => {
  const t = setInterval(() => { if (window.SDV && window.SDV.app) { clearInterval(t); res(); } }, 50);
  setTimeout(() => { clearInterval(t); res(); }, 5000);
});
if (!window.SDV || !window.SDV.app) { console.log('❌ 应用脚本未加载'); process.exit(1); }

const buf = fs.readFileSync(SAVE);
const fakeFile = { name: '滔滔浩浩_392399889', handle: null, async arrayBuffer() { return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength); } };
await window.SDV.app.openFile(fakeFile);

const doc = window.document, SDV = window.SDV, api = SDV.app.api, ctx = api.ctx;
let ok = true;
function check(label, cond) { console.log((cond ? '✅' : '❌') + ' ' + label); if (!cond) ok = false; }

// ---- M4 渲染不崩溃 ----
SDV.app.activate('farm');
const fPanel = doc.getElementById('panel-farm');
check('M4 农场面板渲染（含「农场地图规划器」）', fPanel.innerHTML.includes('农场地图规划器'));
check('M4 不含「开发中」占位', !fPanel.innerHTML.includes('开发中'));
check('M4 画布元素存在', !!fPanel.querySelector('#farm-canvas'));
check('M4 图层开关存在', fPanel.querySelectorAll('#layer-bar [data-layer]').length >= 5);
check('M4 缩放滑块存在', !!fPanel.querySelector('#f-zoom'));
check('M4 批量按钮存在', !!fPanel.querySelector('#f-ripen') && !!fPanel.querySelector('#f-water'));

// ---- 建筑编辑（保留 data-bx/data-by，与历史测试兼容）----
const bx = fPanel.querySelector('[data-bx]');
check('M4 建筑 tileX 输入存在', !!bx);
if (bx) {
  const idx = bx.dataset.bx;
  bx.value = '33';
  bx.dispatchEvent(new window.Event('change', { bubbles: true }));
  check('M4 建筑移动写入生效', SDV.P.getText(ctx, `SaveGame.locations.[@name=Farm].buildings.[${idx}].tileX`) === '33');
  api.engine.undo();
  check('M4 建筑移动可撤销', SDV.P.getText(ctx, `SaveGame.locations.[@name=Farm].buildings.[${idx}].tileX`) !== '33');
}

// ---- 批量浇水（PatchEngine 复合命令，不崩溃且记录改动）----
const waterBtn = fPanel.querySelector('#f-water');
const cBefore = api.engine.changes.length;
waterBtn.dispatchEvent(new window.Event('click', { bubbles: true }));
check('M4 全部耕地浇水不崩溃且记录改动', api.engine.changes.length > cBefore);
api.engine.undo();

// ---- 批量成熟 ----
const ripenBtn = fPanel.querySelector('#f-ripen');
const cBefore2 = api.engine.changes.length;
ripenBtn.dispatchEvent(new window.Event('click', { bubbles: true }));
check('M4 全部作物成熟不崩溃且记录改动', api.engine.changes.length > cBefore2);
api.engine.undo();

// ---- 放置物品路径（tool=place + 画布 mousedown，坐标 0,0）----
const placeBtn = fPanel.querySelector('[data-tool="place"]');
check('M4 放置工具按钮存在', !!placeBtn);
if (placeBtn) {
  placeBtn.dispatchEvent(new window.Event('click', { bubbles: true }));
  const itemInput = fPanel.querySelector('#f-item');
  if (itemInput) itemInput.value = '645';
  const cv = fPanel.querySelector('#farm-canvas');
  const before = (SDV.P.resolve(ctx, 'SaveGame.locations.[@name=Farm].objects') || { children: [] }).children.length;
  const md = new window.MouseEvent('mousedown', { bubbles: true, clientX: 0, clientY: 0 });
  const mu = new window.MouseEvent('mouseup', { bubbles: true, clientX: 0, clientY: 0 });
  cv.dispatchEvent(md); cv.dispatchEvent(mu);
  const after = (SDV.P.resolve(ctx, 'SaveGame.locations.[@name=Farm].objects') || { children: [] }).children.length;
  check('M4 放置物品路径不崩溃（对象数未减少）', after >= before);
}

console.log(ok ? '\n🎉 t8 农场模块测试通过' : '\n💥 t8 存在失败项');
process.exit(ok ? 0 : 1);
