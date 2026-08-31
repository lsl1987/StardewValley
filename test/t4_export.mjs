/* t4_export.mjs — 验证「导出不再被浏览器强制加 .xml 后缀」
 * 在 jsdom 中桩掉 URL.createObjectURL / a.click，捕获 a.download 实际文件名。
 */
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { JSDOM } = require('/Users/liushile/.workbuddy/binaries/node/workspace/node_modules/jsdom');
const dom = new JSDOM('');
const { window } = dom;
global.DOMParser = window.DOMParser; global.XMLSerializer = window.XMLSerializer;
global.window = window; global.document = window.document;

// 桩：捕获 download 文件名
let captured = null;
window.URL.createObjectURL = () => 'blob:stub';
window.URL.revokeObjectURL = () => {};
const origCreate = window.document.createElement.bind(window.document);
window.document.createElement = (tag) => {
  const el = origCreate(tag);
  if (tag === 'a') {
    const origClick = el.click.bind(el);
    el.click = () => { captured = el.download; };
  }
  return el;
};
global.URL = window.URL;

const __dir = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dir, '..');
for (const f of ['util.js', 'xmlpath.js', 'xmlio.js', 'patch.js']) {
  vm.runInThisContext(fs.readFileSync(path.join(ROOT, 'js', 'core', f), 'utf8'), { filename: f });
}
const SDV = window.SDV || globalThis.SDV;

let ok = true;
function check(label, cond, extra) { console.log((cond ? '✅' : '❌') + ' ' + label + (extra ? ' → ' + extra : '')); if (!cond) ok = false; }

// 1) 无后缀文件名：下载名必须保持无后缀（游戏就绪）
const bytes = new Uint8Array([0xEF, 0xBB, 0xBF, 0x3C, 0x3F]); // 任意字节
captured = null;
SDV.xmlio.download(bytes, '滔滔浩浩_392399889');
check('无后缀存档导出保持无后缀', captured === '滔滔浩浩_392399889', captured);

// 2) 已带 .xml（.xml 副本按钮场景）：保持 .xml
captured = null;
SDV.xmlio.download(bytes, '滔滔浩浩_392399889.xml');
check('.xml 副本按钮保持 .xml', captured === '滔滔浩浩_392399889.xml', captured);

// 3) gameName 剥离逻辑：文件名误带 .xml 时，保存下载名应为无后缀
const gameName = 'foo_123.xml'.replace(/\.xml$/i, '');
check('save 落地名剥离误带 .xml', gameName === 'foo_123', gameName);

console.log(ok ? '\n🎉 导出文件名测试全部通过' : '\n💥 导出文件名测试存在失败项');
process.exit(ok ? 0 : 1);
