// M6 手册回归：① 无需打开存档即可查询（noSave）；② 分类 chips + 检索；③ 物品 ID 正确性抽样。
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { JSDOM } = require('/Users/liushile/.workbuddy/binaries/node/workspace/node_modules/jsdom');

const __dir = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dir, '..');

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
const doc = window.document, SDV = window.SDV;
let ok = true;
function check(label, cond) { console.log((cond ? '✅' : '❌') + ' ' + label); if (!cond) ok = false; }

// ---- ① 未打开存档也能打开手册 ----
check('未打开存档时 ctx 为空', !SDV.app.api.ctx);
SDV.app.activate('manual');
const mPanel = doc.getElementById('panel-manual');
check('M6 未打开存档也能渲染手册', mPanel.innerHTML.includes('物品速查手册'));
check('M6 未打开存档不显示「请先打开存档」', !mPanel.innerHTML.includes('请先打开存档'));
check('M6 分类 chips 存在', mPanel.querySelectorAll('#manual-cats .chip').length > 1);
check('M6 提示语不再标注「Q7 待接入」', !mPanel.innerHTML.includes('Q7，待接入') && !mPanel.innerHTML.includes('待接入'));
check('M6 提示语说明 .xnb 解包', /xnb/i.test(mPanel.innerHTML));

// ---- 检索 ----
const search = doc.getElementById('manual-search');
search.value = '645';
search.dispatchEvent(new window.Event('input', { bubbles: true }));
check('M6 ID 检索「645」有结果', doc.getElementById('manual-results').innerHTML.includes('ID 645'));
search.value = '铱';
search.dispatchEvent(new window.Event('input', { bubbles: true }));
check('M6 中文检索「铱」有结果', doc.getElementById('manual-results').innerHTML.includes('铱'));
search.value = 'sprinkler';
search.dispatchEvent(new window.Event('input', { bubbles: true }));
check('M6 英文检索「sprinkler」有结果', /sprinkler/i.test(doc.getElementById('manual-results').innerHTML));

// ---- ③ 物品 ID 正确性抽样（实证校准，见 items.js v2）----
const I = SDV.itemIndex;
function zh(id) { const e = I.get(String(id)) || I.get(id); return e ? (e.zh || e.en) : null; }
check('物品 430 = 松露', zh('430') === '松露');
check('物品 645 = 铱制洒水器', zh('645') === '铱制洒水器');
check('物品 260 = 辣椒', zh('260') === '辣椒');
check('物品 482 = 辣椒种子', zh('482') === '辣椒种子');
check('物品 390 = 石头', zh('390') === '石头');
check('物品 388 = 木头', zh('388') === '木头');
check('物品 378 = 铜矿石', zh('378') === '铜矿石');
check('物品 424 = 奶酪', zh('424') === '奶酪');
check('物品 262 = 小麦', zh('262') === '小麦');
check('物品 454 = 上古水果', zh('454') === '上古水果');
check('物品 710 = 蟹笼', zh('710') === '蟹笼');
check('物品 8 = 稻草人', zh('8') === '稻草人');
check('大件 (BC)13 = 熔炉', (I.get('(BC)13') || {}).zh === '熔炉');
check('戒指 (R)527 = 铱之戒', (I.get('(R)527') || {}).zh === '铱之戒');
check('靴 (B)514 = 太空靴', (I.get('(B)514') || {}).zh === '太空靴');
check('武器 (W)4 = 银河之剑', (I.get('(W)4') || {}).zh === '银河之剑');
check('总条数 ≥ 480', (SDV.items || []).length >= 480);

// ---- 分类筛选联动 ----
const chip = mPanel.querySelector('#manual-cats .chip');
if (chip) { chip.dispatchEvent(new window.Event('click', { bubbles: true })); check('M6 点击分类 chip 不崩溃', !!mPanel.querySelector('#manual-results')); }

console.log(ok ? '\n🎉 t9 手册/物品测试通过' : '\n💥 t9 存在失败项');
process.exit(ok ? 0 : 1);
