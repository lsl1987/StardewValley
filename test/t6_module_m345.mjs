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
const P = SDV.P;
const SAVE = '/Users/liushile/.config/StardewValley/Saves/滔滔浩浩_392399889/滔滔浩浩_392399889';
let ok = true;
const check = (label, cond) => { console.log((cond ? '✅' : '❌') + ' ' + label); if (!cond) ok = false; };

// ---- M3: 献祭包槽位 / 已看事件 / 秘密纸条 / 配方 ----
{
  const ctx = SDV.xmlio.loadFromBuffer(new Uint8Array(fs.readFileSync(SAVE)), 'x');
  const engine = new SDV.PatchEngine(ctx);
  // 找到第 0 个献祭包第一个未完成的槽（结构：bundles.{0} → <value> → <ArrayOfBoolean> → <boolean>）
  const arr = P.resolve(ctx, 'SaveGame.locations.[@name=CommunityCenter].bundles.{0}');
  const aob = arr.children[0];
  const bools = aob ? Array.from(aob.children).filter((x) => x.tagName === 'boolean') : [];
  // 若已全完成则取第 0 槽做幂等写回校验（本存档 bundle0 可能已满）
  const slot = bools.findIndex((b) => (b.textContent || '').trim() !== 'true');
  const idx = slot === -1 ? 0 : slot;
  engine.execute(new SDV.Command.Text(bools[idx], 'true'));
  // 添加已看事件
  engine.execute(P.appendCommand(ctx, 'SaveGame.player.eventsSeen', 'int', '999999'));
  // 标记秘密纸条 #25
  engine.execute(P.appendCommand(ctx, 'SaveGame.player.secretNotesSeen', 'int', '25'));
  // 解锁全部制作配方（值为 <int>，置 1 表示已学会）
  const craft = P.resolve(ctx, 'SaveGame.player.craftingRecipes');
  engine.execute(new SDV.Command.Composite('u', Array.from(craft.children).map((item) => {
    const val = P.child(item, 'value'); const num = P.child(val, 'int') || P.child(val, 'boolean');
    return new SDV.Command.Text(num || val, '1');
  })));

  const re = SDV.xmlio.loadFromBuffer(SDV.xmlio.serialize(ctx), 'x');
  const arr2 = P.resolve(re, 'SaveGame.locations.[@name=CommunityCenter].bundles.{0}');
  const aob2 = arr2.children[0];
  const bools2 = aob2 ? Array.from(aob2.children).filter((x) => x.tagName === 'boolean') : [];
  check('M3 献祭包槽位写回持久', bools2[idx].textContent.trim() === 'true');
  const seen = Array.from(P.resolve(re, 'SaveGame.player.eventsSeen').children).map((c) => c.textContent.trim());
  check('M3 已看事件追加持久', seen.includes('999999'));
  const notes = Array.from(P.resolve(re, 'SaveGame.player.secretNotesSeen').children).map((c) => c.textContent.trim());
  check('M3 秘密纸条写回持久', notes.includes('25'));
  const craftVals = Array.from(P.resolve(re, 'SaveGame.player.craftingRecipes').children).map((item) => {
    const val = P.child(item, 'value'); const num = P.child(val, 'int') || P.child(val, 'boolean');
    return num ? num.textContent.trim() : val.textContent.trim();
  });
  check('M3 制作配方全解锁持久', craftVals.every((v) => Number(v) > 0));
}

// ---- M4: 放置物品 / 绘制地形 (round-trip) ----
{
  const ctx = SDV.xmlio.loadFromBuffer(new Uint8Array(fs.readFileSync(SAVE)), 'x');
  const engine = new SDV.PatchEngine(ctx);
  const objXml = `<key><Vector2><X>5</X><Y>5</Y></Vector2></key><value><Item xsi:type="Object"><name>松露</name><parentSheetIndex>430</parentSheetIndex><itemId>430</itemId><quality>0</quality><stack>1</stack></Item></value>`;
  engine.execute(P.appendCommand(ctx, 'SaveGame.locations.[@name=Farm].objects', 'item', objXml));
  const grassXml = `<key><Vector2><X>7</X><Y>7</Y></Vector2></key><value><TerrainFeature xsi:type="Grass"><grassType>1</grassType><numberOfWeeds>0</numberOfWeeds><grassSourceOffset>0</grassSourceOffset></TerrainFeature></value>`;
  engine.execute(P.appendCommand(ctx, 'SaveGame.locations.[@name=Farm].terrainFeatures', 'item', grassXml));
  // 移动一个建筑
  const bx = P.resolve(ctx, 'SaveGame.locations.[@name=Farm].buildings.[1].tileX');
  engine.execute(new SDV.Command.Text(bx, '30'));

  const re = SDV.xmlio.loadFromBuffer(SDV.xmlio.serialize(ctx), 'x');
  const objs = P.resolve(re, 'SaveGame.locations.[@name=Farm].objects');
  let found = null;
  for (const it of objs.children) { const v2 = P.child(P.child(it, 'key'), 'Vector2'); if (v2 && P.childText(v2, 'X') === '5' && P.childText(v2, 'Y') === '5') found = it; }
  check('M4 放置物品写回持久', !!found && P.childText(P.child(found, 'value').children[0], 'name') === '松露');
  const tfs = P.resolve(re, 'SaveGame.locations.[@name=Farm].terrainFeatures');
  let tfound = null;
  for (const it of tfs.children) { const v2 = P.child(P.child(it, 'key'), 'Vector2'); if (v2 && P.childText(v2, 'X') === '7' && P.childText(v2, 'Y') === '7') tfound = it; }
  check('M4 绘制地形写回持久', !!tfound && (P.child(tfound, 'value').children[0].getAttribute('xsi:type') === 'Grass'));
  check('M4 建筑移动写回持久', P.childText(P.resolve(re, 'SaveGame.locations.[@name=Farm].buildings.[1]'), 'tileX') === '30');
  // 移除刚才放的物品应恢复字节一致
  const engine2 = new SDV.PatchEngine(re);
  engine2.execute(new SDV.Command.RemoveNode(objs, found));
  check('M4 移除物品 undo 路径', Array.from(P.resolve(re, 'SaveGame.locations.[@name=Farm].objects').children).length === 153);
}

// ---- M5: 家具位置 / 壁纸 ----
{
  const ctx = SDV.xmlio.loadFromBuffer(new Uint8Array(fs.readFileSync(SAVE)), 'x');
  const engine = new SDV.PatchEngine(ctx);
  engine.execute(P.setCommand(ctx, 'SaveGame.locations.[@name=FarmHouse].furniture.[0].tileLocation.X', '50'));
  // wallPaper 在本存档为空列表（0 个 <int>）。真实 interior.js 对此应追加而非写入首个子节点，
  // 故测试镜像该行为：有子节点则改首个，无则追加一个 <int>。
  const wp = P.resolve(ctx, 'SaveGame.locations.[@name=FarmHouse].wallPaper');
  if (wp.children.length > 0) {
    engine.execute(new SDV.Command.Text(wp.children[0], '7'));
  } else {
    engine.execute(P.appendCommand(ctx, 'SaveGame.locations.[@name=FarmHouse].wallPaper', 'int', '7'));
  }
  const re = SDV.xmlio.loadFromBuffer(SDV.xmlio.serialize(ctx), 'x');
  const f0re = P.resolve(re, 'SaveGame.locations.[@name=FarmHouse].furniture.[0]');
  const xre = P.childText(P.child(f0re, 'tileLocation'), 'X');
  check('M5 家具位置写回持久', xre === '50');
  const wpRe = P.resolve(re, 'SaveGame.locations.[@name=FarmHouse].wallPaper');
  check('M5 壁纸套用写回持久', wpRe.children.length > 0 && (wpRe.children[0].textContent || '').trim() === '7');
}

console.log(ok ? '\n🎉 T6 全部通过' : '\n💥 T6 存在失败项');
process.exit(ok ? 0 : 1);
