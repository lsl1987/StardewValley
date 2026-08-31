/* modules/event.js — M3 事件进度（详细设计 §10）
 * 编辑：player.eventsSeen（已看事件）/ player.secretNotesSeen（秘密纸条）/
 *       locations.CommunityCenter.bundles（献祭包）/ SaveGame.specialOrders（特别订单）/
 *       player.craftingRecipes + cookingRecipes（配方解锁）
 * 全部经 PatchEngine 事务写入，支持撤销。
 */
(function (root) {
  const SDV = (root.SDV = root.SDV || {});
  SDV.modules = SDV.modules || {};
  const P = SDV.P;

  const CC = 'SaveGame.locations.[@name=CommunityCenter].bundles';
  const SEEN = 'SaveGame.player.eventsSeen';
  const NOTES = 'SaveGame.player.secretNotesSeen';
  const CRAFT = 'SaveGame.player.craftingRecipes';
  const COOK = 'SaveGame.player.cookingRecipes';
  const SPEC = 'SaveGame.specialOrders';

  // 社区中心献祭包参考名（以 Wiki 标准版为准；索引以存档为准）
  const BUNDLE_NAMES = {
    0: '春季觅食', 1: '夏季觅食', 2: '秋季觅食', 3: '冬季觅食', 4: '建筑', 5: '异国觅食',
    6: '春季作物', 7: '夏季作物', 8: '秋季作物', 9: '冬季作物', 10: '动物', 11: '工匠', 12: '大厨',
    13: '河鱼', 14: '湖鱼', 15: '海鱼', 16: '夜钓', 17: '蟹笼', 18: '特产品',
    19: '黑曜石', 20: '浮木', 21: '电池组', 22: '火石英',
    23: '金库 2,500', 24: '金库 5,000', 25: '金库 10,000', 26: '金库 25,000',
    27: '布告栏·野生动物', 28: '布告栏·工匠', 29: '布告栏·厨师', 30: '布告栏·附魔',
  };

  function render(api, panel) {
    const c = api.ctx;
    panel.innerHTML = `
      <div class="card"><h3>事件进度（M3）</h3>
        <p class="hint">已看事件、秘密纸条、社区中心献祭包、特别订单与配方解锁。修改即时写入并支持撤销（Ctrl+Z）。</p>
        ${eventsCard(c, api)}
        ${notesCard(c, api)}
        ${bundlesCard(c, api)}
        ${specCard(c, api)}
        ${recipesCard(c, api)}
      </div>`;
    bind(api, panel, c);
  }

  // ---------- 已看事件 ----------
  function eventsCard(c, api) {
    const ids = listInts(c, SEEN);
    const rows = ids.map((id) => {
      const e = SDV.eventIndex.get(String(id));
      const name = e ? e.zh : (isNaN(+id) ? id : ('事件 #' + id));
      return `<div class="ev-row"><span class="ev-name">${esc(name)}</span><span class="meta">${esc(String(id))}</span><button class="mini danger" data-rm-ev="${esc(String(id))}">✕</button></div>`;
    }).join('');
    return `<div class="sub"><h4>已看事件（${ids.length}）</h4>
      <div class="row tight">
        <input id="ev-add" placeholder="事件ID 或 中文名（如 阿比盖尔 6 心事件）">
        <button class="mini" id="ev-add-btn">添加</button>
        <button class="mini" id="ev-clear">清空全部</button>
      </div>
      <div class="ev-list" id="ev-list">${rows || '<div class="empty">无</div>'}</div>
    </div>`;
  }

  // ---------- 秘密纸条 ----------
  function notesCard(c, api) {
    const seen = new Set(listInts(c, NOTES).map(String));
    const boxes = [];
    for (let i = 0; i <= 25; i++) {
      boxes.push(`<label class="chk"><input type="checkbox" data-note="${i}" ${seen.has(String(i)) ? 'checked' : ''}>#${i}</label>`);
    }
    return `<div class="sub"><h4>秘密纸条（已读 ${seen.size}/26）</h4>
      <div class="chk-grid">${boxes.join('')}</div>
      <button class="mini" id="note-all">全部标记已读</button>
    </div>`;
  }

  // ---------- 献祭包 ----------
  function bundlesCard(c, api) {
    const el = P.resolve(c, CC);
    if (!el) return `<div class="sub"><h4>社区中心献祭包</h4><div class="empty">本存档未找到 CommunityCenter.bundles</div></div>`;
    const keys = P.listKeys(c, CC).map(Number).sort((a, b) => a - b);
    const groups = keys.map((k) => {
      const arr = P.resolve(c, `${CC}.{${k}}`);
      // 结构：bundles.{k} → <value> → <ArrayOfBoolean> → <boolean>…
      const aob = arr ? arr.children[0] : null;
      const bools = aob ? Array.from(aob.children).filter((x) => x.tagName === 'boolean') : [];
      const done = bools.filter((b) => (b.textContent || '').trim() === 'true').length;
      const slots = bools.map((b, i) =>
        `<label class="chk"><input type="checkbox" data-bk="${k}" data-bi="${i}" ${b.textContent.trim() === 'true' ? 'checked' : ''}>槽${i + 1}</label>`).join('');
      return `<div class="bundle">
        <div class="bundle-head"><b>${BUNDLE_NAMES[k] || ('献祭包 #' + k)}</b><span class="meta">${done}/${bools.length}</span>
          <button class="mini" data-bk-all="${k}">全完成</button></div>
        <div class="chk-grid">${slots}</div>
      </div>`;
    }).join('');
    return `<div class="sub"><h4>社区中心献祭包（${keys.length} 个）</h4>
      <p class="hint">勾选表示对应材料已放入。名称以 Wiki 标准版为参考，索引以存档为准。</p>
      ${groups}
    </div>`;
  }

  // ---------- 特别订单 ----------
  function specCard(c, api) {
    const el = P.resolve(c, SPEC);
    const n = el ? el.children.length : 0;
    if (n === 0) return `<div class="sub"><h4>特别订单（进行中 ${n}）</h4><div class="empty">当前无进行中的特别订单</div></div>`;
    const items = Array.from(el.children).map((it, i) => {
      const qk = P.childText(it, 'questKey') || it.getAttribute('xsi:type') || '?';
      return `<div class="ev-row"><span class="ev-name">${esc(qk)}</span><button class="mini danger" data-rm-spec="${i}">✕</button></div>`;
    }).join('');
    return `<div class="sub"><h4>特别订单（进行中 ${n}）</h4>
      <button class="mini" id="spec-clear">清空进行中订单</button>
      <div class="ev-list">${items}</div>
    </div>`;
  }

  // ---------- 配方 ----------
  function recipesCard(c, api) {
    const craft = P.listKeys(c, CRAFT).length;
    const cook = P.listKeys(c, COOK).length;
    return `<div class="sub"><h4>配方解锁</h4>
      <div class="row tight"><span class="meta">制作配方 ${craft} 项 · 烹饪配方 ${cook} 项</span></div>
      <div class="row tight">
        <button class="mini" id="unlock-craft">解锁全部制作配方</button>
        <button class="mini" id="unlock-cook">解锁全部烹饪配方</button>
      </div>
    </div>`;
  }

  // ---------- 事件绑定 ----------
  function bind(api, panel, c) {
    const addBtn = panel.querySelector('#ev-add-btn');
    if (addBtn) addBtn.addEventListener('click', () => {
      const raw = panel.querySelector('#ev-add').value.trim();
      if (!raw) return api.toast('请输入事件ID或中文名');
      const id = resolveEventId(raw);
      if (id == null) return api.toast('无法识别该事件（仅支持数字ID或内置词典中的中文名）');
      addInt(api, c, SEEN, String(id));
      api.toast('已标记已看：' + raw);
    });
    panel.querySelectorAll('[data-rm-ev]').forEach((b) => b.addEventListener('click', () => {
      removeInt(api, c, SEEN, b.dataset.rmEv);
      api.toast('已移除已看事件');
    }));
    const clearBtn = panel.querySelector('#ev-clear');
    if (clearBtn) clearBtn.addEventListener('click', () => {
      const el = P.resolve(c, SEEN);
      if (el) api.apply(new SDV.Command.Composite('清空已看事件', Array.from(el.children).map((ch) => new SDV.Command.RemoveNode(el, ch))));
      api.toast('已清空全部已看事件');
    });
    panel.querySelectorAll('[data-note]').forEach((cb) => cb.addEventListener('change', () => {
      if (cb.checked) addInt(api, c, NOTES, cb.dataset.note);
      else removeInt(api, c, NOTES, cb.dataset.note);
    }));
    const noteAll = panel.querySelector('#note-all');
    if (noteAll) noteAll.addEventListener('click', () => {
      api.engine.beginBatch('全部秘密纸条已读');
      for (let i = 0; i <= 25; i++) addInt(api, c, NOTES, String(i));
      api.engine.endBatch();
      SDV.app.refresh();
      api.toast('已标记全部秘密纸条');
    });
    // 献祭包槽位
    panel.querySelectorAll('[data-bk][data-bi]').forEach((cb) => cb.addEventListener('change', () => {
      setSlot(api, c, +cb.dataset.bk, +cb.dataset.bi, cb.checked);
    }));
    panel.querySelectorAll('[data-bk-all]').forEach((b) => b.addEventListener('click', () => {
      const k = +b.dataset.bkAll;
      const arr = P.resolve(c, `${CC}.{${k}}`);
      if (!arr) return;
      const aob = arr.children[0];
      const cmds = aob ? Array.from(aob.children).filter((x) => x.tagName === 'boolean').map((b2) => new SDV.Command.Text(b2, 'true')) : [];
      api.apply(new SDV.Command.Composite('献祭包全完成 #' + k, cmds));
      api.toast('献祭包「' + (BUNDLE_NAMES[k] || k) + '」已全完成');
    }));
    // 特别订单
    const specClear = panel.querySelector('#spec-clear');
    if (specClear) specClear.addEventListener('click', () => {
      const el = P.resolve(c, SPEC);
      if (el) api.apply(new SDV.Command.Composite('清空特别订单', Array.from(el.children).map((ch) => new SDV.Command.RemoveNode(el, ch))));
      api.toast('已清空进行中订单');
    });
    panel.querySelectorAll('[data-rm-spec]').forEach((b) => b.addEventListener('click', () => {
      const i = +b.dataset.rmSpec; const el = P.resolve(c, SPEC);
      const ch = el && el.children[i];
      if (ch && ch.parentNode) api.apply(new SDV.Command.RemoveNode(el, ch));
    }));
    // 配方
    const uc = panel.querySelector('#unlock-craft');
    if (uc) uc.addEventListener('click', () => unlockAll(api, c, CRAFT));
    const uo = panel.querySelector('#unlock-cook');
    if (uo) uo.addEventListener('click', () => unlockAll(api, c, COOK));
  }

  // ---------- 命令助手 ----------
  function listInts(c, path) {
    const el = P.resolve(c, path);
    if (!el) return [];
    return Array.from(el.children).map((ch) => (ch.textContent || '').trim());
  }
  function addInt(api, c, path, val) {
    const el = P.resolve(c, path);
    if (!el) return;
    if (Array.from(el.children).some((ch) => (ch.textContent || '').trim() === val)) { api.toast('已存在'); return; }
    api.apply(P.appendCommand(c, path, 'int', val));
  }
  function removeInt(api, c, path, val) {
    const el = P.resolve(c, path);
    if (!el) return;
    for (const ch of Array.from(el.children)) {
      if ((ch.textContent || '').trim() === val) { api.apply(new SDV.Command.RemoveNode(el, ch)); break; }
    }
  }
  function setSlot(api, c, bundleKey, idx, val) {
    const arr = P.resolve(c, `${CC}.{${bundleKey}}`);
    if (!arr) return;
    const aob = arr.children[0];
    const bool = aob && aob.children[idx];
    if (!bool) return;
    api.apply(new SDV.Command.Text(bool, val ? 'true' : 'false'));
  }
  function resolveEventId(raw) {
    if (/^\d+$/.test(raw)) return raw;
    if (SDV.eventIndex.has(raw)) return SDV.eventIndex.get(raw).id;
    const hit = SDV.events.find((e) => e.zh === raw || e.id === raw);
    return hit ? hit.id : null;
  }
  function unlockAll(api, c, path) {
    const el = P.resolve(c, path);
    if (!el) return;
    // 结构：<item><key><string>名称</string></key><value><int>N</int></value></item>
    // N=0 表示未学会；置为 1 即视为已学会（解锁）。
    const cmds = [];
    for (const item of Array.from(el.children)) {
      if (item.tagName !== 'item') continue;
      const val = P.child(item, 'value');
      if (!val) continue;
      const num = P.child(val, 'int') || P.child(val, 'boolean');
      cmds.push(new SDV.Command.Text(num || val, '1'));
    }
    api.apply(new SDV.Command.Composite('解锁全部', cmds));
    api.toast('已解锁全部');
  }

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m])); }

  SDV.modules.event = { id: 'event', title: '事件', render };
})(typeof window !== 'undefined' ? window : this);
