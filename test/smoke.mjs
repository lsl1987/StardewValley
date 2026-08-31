// DOM 冒烟测试：在 jsdom 中加载 index.html + 全部脚本，打开真实存档，
// 验证 app.js 不报错且面板正确渲染（M1 摘要/状态/校验 + M6 手册检索）。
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
  runScripts: 'dangerously',
  resources: 'usable',
  pretendToBeVisual: true,
  url: 'file://' + ROOT + '/index.html',
});
const { window } = dom;

// 等待应用脚本加载完成（app.js 暴露 window.SDV.app）
await new Promise((res) => {
  const t = setInterval(() => {
    if (window.SDV && window.SDV.app) { clearInterval(t); res(); }
  }, 50);
  setTimeout(() => { clearInterval(t); res(); }, 5000);
});

if (!window.SDV || !window.SDV.app) {
  console.log('❌ 应用脚本未加载，window.SDV.app 不存在');
  process.exit(1);
}
console.log('✅ 全部脚本加载成功，window.SDV.app 已就绪');

// 用假文件对象驱动 openFile（jsdom 无 File.handle / 文件选择）
const buf = fs.readFileSync(SAVE);
const fakeFile = {
  name: '滔滔浩浩_392399889',
  handle: null,
  async arrayBuffer() { return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength); },
};
await window.SDV.app.openFile(fakeFile);

const doc = window.document;
const SDV = window.SDV;
const api = SDV.app.api;
const ctx = api.ctx;

let ok = true;
function check(label, cond) { console.log((cond ? '✅' : '❌') + ' ' + label); if (!cond) ok = false; }

// ---- M1 人物模块渲染 ----
SDV.app.activate('player');
const pPanel = doc.getElementById('panel-player');
check('M1 摘要含「金币」', pPanel.innerHTML.includes('金币'));
check('M1 职业技能卡片渲染', pPanel.innerHTML.includes('职业技能'));
check('M1 背包卡片渲染', pPanel.innerHTML.includes('背包'));
check('M1 职业 chip 存在（如 牧场主）', pPanel.innerHTML.includes('牧场主'));

// 编辑金币（M1 财富）→ 撤销：走真实输入框 change 事件路径
const moneyBefore = SDV.P.getText(ctx, 'SaveGame.player.money');
const moneyInput = pPanel.querySelector('[data-path="SaveGame.player.money"]');
check('M1 金币输入框已正确绑定(data-path)', !!moneyInput);
moneyInput.value = '888888';
moneyInput.dispatchEvent(new window.Event('change', { bubbles: true }));
check('M1 金币改后回读=888888', SDV.P.getText(ctx, 'SaveGame.player.money') === '888888');
api.engine.undo();
check('M1 金币撤销恢复', SDV.P.getText(ctx, 'SaveGame.player.money') === moneyBefore);

// 职业切换：添加 ID 20（铁匠）后应出现在 chip.on
const proBefore = SDV.validate.getProfessionIds(ctx);
if (!proBefore.includes(20)) {
  const chip = pPanel.querySelector('[data-pro="20"]');
  chip.dispatchEvent(new window.Event('click', { bubbles: true }));
  check('M1 切换职业后含 ID 20', SDV.validate.getProfessionIds(ctx).includes(20));
  api.engine.undo();
  check('M1 职业切换可撤销', !SDV.validate.getProfessionIds(ctx).includes(20));
}

// ---- M2 邻居关系模块渲染 + 编辑 ----
SDV.app.activate('social');
const sPanel = doc.getElementById('panel-social');
check('M2 NPC 卡片渲染', sPanel.querySelectorAll('.npc-card').length > 0);
const cards = sPanel.querySelectorAll('.npc-card').length;
check('M2 含未建立关系入口或已知 NPC（卡片数≥36）', cards >= 36);
// 编辑 Abigail 好感度（若存在）
const abiSlider = sPanel.querySelector('[data-pts="Abigail"]');
if (abiSlider) {
  abiSlider.value = '2000';
  abiSlider.dispatchEvent(new window.Event('change', { bubbles: true }));
  const v = SDV.P.getText(ctx, 'SaveGame.player.friendshipData.{Abigail}.Friendship.Points');
  check('M2 Abigail 好感度写入=2000', v === '2000');
  api.engine.undo();
  check('M2 好感度可撤销', SDV.P.getText(ctx, 'SaveGame.player.friendshipData.{Abigail}.Friendship.Points') !== '2000');
} else {
  check('M2 Abigail 卡片存在', false);
}

// ---- M6 手册检索 ----
SDV.app.activate('manual');
const search = doc.getElementById('manual-search');
search.value = '铱';
search.dispatchEvent(new window.Event('input', { bubbles: true }));
check('M6 中文检索「铱」有结果', doc.getElementById('manual-results').innerHTML.includes('铱'));
search.value = '645';
search.dispatchEvent(new window.Event('input', { bubbles: true }));
check('M6 ID检索「645」有结果', doc.getElementById('manual-results').innerHTML.includes('ID 645'));
search.value = 'sprinkler';
search.dispatchEvent(new window.Event('input', { bubbles: true }));
check('M6 英文检索「sprinkler」有结果', /sprinkler/i.test(doc.getElementById('manual-results').innerHTML));

// ---- M3 事件进度模块渲染 + 编辑 ----
SDV.app.activate('event');
const ePanel = doc.getElementById('panel-event');
check('M3 事件面板渲染', ePanel.innerHTML.includes('事件进度'));
check('M3 不含「开发中」占位', !ePanel.innerHTML.includes('开发中'));
const allBk = Array.from(ePanel.querySelectorAll('[data-bk][data-bi]'));
check('M3 献祭包槽位复选框存在', allBk.length > 0);
if (allBk.length) {
  const readVal = (c) => {
    const arr = SDV.P.resolve(ctx, 'SaveGame.locations.[@name=CommunityCenter].bundles.{' + c.dataset.bk + '}');
    const aob = arr ? arr.children[0] : null;
    const bools = aob ? Array.from(aob.children).filter((x) => x.tagName === 'boolean') : [];
    return bools[+c.dataset.bi] ? bools[+c.dataset.bi].textContent.trim() : null;
  };
  // 优先挑一个当前为 false 的槽位，确保「勾选」是真实的状态变化；
  // 若全部已完成，则回退到首个槽位并切到 false 验证撤销同样可恢复。
  const bk = allBk.find((c) => readVal(c) !== 'true') || allBk[0];
  const before = readVal(bk);
  bk.checked = (before !== 'true');
  bk.dispatchEvent(new window.Event('change', { bubbles: true }));
  check('M3 献祭包槽位写入生效', readVal(bk) !== before);
  api.engine.undo();
  check('M3 献祭包可撤销', readVal(bk) === before);
}

// ---- M4 农场模块渲染 + 建筑移动 ----
SDV.app.activate('farm');
const fPanel = doc.getElementById('panel-farm');
check('M4 农场面板渲染', fPanel.innerHTML.includes('农场地图'));
check('M4 不含「开发中」占位', !fPanel.innerHTML.includes('开发中'));
const bx = fPanel.querySelector('[data-bx]');
check('M4 建筑 tileX 输入存在', !!bx);
if (bx) {
  bx.value = '33';
  bx.dispatchEvent(new window.Event('change', { bubbles: true }));
  check('M4 建筑移动写入生效', SDV.P.getText(ctx, 'SaveGame.locations.[@name=Farm].buildings.[' + bx.dataset.bx + '].tileX') === '33');
  api.engine.undo();
  check('M4 建筑移动可撤销', SDV.P.getText(ctx, 'SaveGame.locations.[@name=Farm].buildings.[' + bx.dataset.bx + '].tileX') !== '33');
}

// ---- M5 室内模块渲染 + 家具位置编辑 ----
SDV.app.activate('interior');
const iPanel = doc.getElementById('panel-interior');
check('M5 室内面板渲染', iPanel.innerHTML.includes('室内编辑'));
check('M5 不含「开发中」占位', !iPanel.innerHTML.includes('开发中'));
const fx = iPanel.querySelector('[data-fx]');
check('M5 家具 tileX 输入存在', !!fx);
if (fx) {
  fx.value = '55';
  fx.dispatchEvent(new window.Event('change', { bubbles: true }));
  check('M5 家具位置写入生效', SDV.P.getText(ctx, 'SaveGame.locations.[@name=FarmHouse].furniture.[' + fx.dataset.fx + '].tileLocation.X') === '55');
  api.engine.undo();
  check('M5 家具位置可撤销', SDV.P.getText(ctx, 'SaveGame.locations.[@name=FarmHouse].furniture.[' + fx.dataset.fx + '].tileLocation.X') !== '55');
}

console.log(ok ? '\n🎉 冒烟测试全部通过' : '\n💥 冒烟测试存在失败项');
process.exit(ok ? 0 : 1);
