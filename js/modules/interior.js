/* modules/interior.js — M5 室内编辑（详细设计 §12）
 * FarmHouse 地点：家具（位置/品质/增删）、壁纸/地板（批量套用ID）、冰箱（物品查看/增删）。
 * 经 PatchEngine 写入。
 */
(function (root) {
  const SDV = (root.SDV = root.SDV || {});
  SDV.modules = SDV.modules || {};
  const P = SDV.P, U = SDV.U;
  const FH = 'SaveGame.locations.[@name=FarmHouse]';
  const fhPath = (s) => `${FH}.${s}`;
  const QUAL = [{ v: 0, zh: '普通' }, { v: 1, zh: '银' }, { v: 2, zh: '金' }, { v: 4, zh: '铱' }];

  function render(api, panel) {
    const c = api.ctx;
    const fh = P.resolve(c, FH);
    if (!fh) { panel.innerHTML = '<div class="card"><div class="empty">未找到 FarmHouse 地点</div></div>'; return; }
    const furN = (P.resolve(c, fhPath('furniture')) || { children: [] }).children.length;
    const wp = P.resolve(c, fhPath('wallPaper'));
    const fl = P.resolve(c, fhPath('floor'));
    panel.innerHTML = `
      <div class="card"><h3>室内编辑（M5 · FarmHouse）</h3>
        <p class="hint">家具 ${furN} 件 · 壁纸段 ${wp ? wp.children.length : 0} · 地板段 ${fl ? fl.children.length : 0}。修改即时写入并支持撤销。</p>
        ${furnitureCard(c, api)}
        ${wallFloorCard(c, api)}
        ${fridgeCard(c, api)}
      </div>`;
    bind(api, panel, c);
  }

  // ---------- 家具 ----------
  function furnitureCard(c, api) {
    const fur = P.resolve(c, fhPath('furniture'));
    const n = fur ? fur.children.length : 0;
    let rows = '';
    for (let i = 0; i < n; i++) {
      const o = fur.children[i];
      const name = P.childText(o, 'name') || P.childText(o, 'itemId') || '?';
      const x = P.childText(o, 'tileLocation') ? P.childText(P.child(o, 'tileLocation'), 'X') : '';
      const y = P.childText(o, 'tileLocation') ? P.childText(P.child(o, 'tileLocation'), 'Y') : '';
      const qual = P.childText(o, 'quality') || '0';
      rows += `<tr>
        <td>${esc(trunc(name, 16))}</td>
        <td><input class="mini-num" data-fx="${i}" value="${x}" style="width:50px"></td>
        <td><input class="mini-num" data-fy="${i}" value="${y}" style="width:50px"></td>
        <td><select data-fq="${i}">${QUAL.map((q) => `<option value="${q.v}" ${String(q.v) === qual ? 'selected' : ''}>${q.zh}</option>`).join('')}</select></td>
        <td><button class="mini danger" data-frm="${i}">✕</button></td>
      </tr>`;
    }
    return `<div class="sub"><h4>家具（${n}）</h4>
      <table class="tbl"><tr><th>名称</th><th>tileX</th><th>tileY</th><th>品质</th><th></th></tr>${rows}</table>
      <div class="row tight"><input id="fur-id" class="mini-num" placeholder="家具ID" style="width:90px"><button class="mini" id="fur-add">添加家具</button>
        <span class="hint">新家具默认放在 (21,11)</span></div>
    </div>`;
  }

  // ---------- 壁纸/地板 ----------
  function wallFloorCard(c, api) {
    const wp = P.resolve(c, fhPath('wallPaper'));
    const fl = P.resolve(c, fhPath('floor'));
    return `<div class="sub"><h4>壁纸 / 地板</h4>
      <div class="row tight"><label>壁纸ID</label><input id="wp-id" class="mini-num" value="${wp && wp.children[0] ? (wp.children[0].textContent || '0') : '0'}" style="width:70px">
        <button class="mini" id="wp-set">套用到全部墙面</button></div>
      <div class="row tight"><label>地板ID</label><input id="fl-id" class="mini-num" value="${fl && fl.children[0] ? (fl.children[0].textContent || '0') : '0'}" style="width:70px">
        <button class="mini" id="fl-set">套用到全部地面</button></div>
      <div class="hint">ID 对应游戏壁纸/地板样式编号（0=默认）。</div>
    </div>`;
  }

  // ---------- 冰箱 ----------
  function fridgeCard(c, api) {
    const fridge = P.resolve(c, fhPath('fridge'));
    if (!fridge) return `<div class="sub"><h4>冰箱</h4><div class="empty">无冰箱</div></div>`;
    const items = P.resolve(c, fhPath('fridge.items'));
    let rows = '';
    if (items) {
      let i = 0;
      for (const item of items.children) {
        if (item.tagName !== 'item') continue;
        const v = P.child(item, 'value'); const o = P.child(v, 'Object');
        const name = o ? (P.childText(o, 'name') || P.childText(o, 'itemId') || '?') : '?';
        const stack = o ? (P.childText(o, 'stack') || '1') : '1';
        rows += `<tr><td>${esc(trunc(name, 16))}</td><td>${esc(stack)}</td><td><button class="mini danger" data-fridge-rm="${i}">✕</button></td></tr>`;
        i++;
      }
    }
    return `<div class="sub"><h4>冰箱物品</h4>
      <table class="tbl"><tr><th>名称</th><th>数量</th><th></th></tr>${rows || '<tr><td colspan="3" class="empty">空</td></tr>'}</table>
      <div class="row tight"><input id="fridge-id" class="mini-num" placeholder="物品ID" style="width:90px"><button class="mini" id="fridge-add">添加到冰箱</button></div>
    </div>`;
  }

  // ---------- 绑定 ----------
  function bind(api, panel, c) {
    panel.querySelectorAll('[data-fx]').forEach((el) => el.addEventListener('change', () => api.set(fhPath(`furniture.[${el.dataset.fx}].tileLocation.X`), el.value)));
    panel.querySelectorAll('[data-fy]').forEach((el) => el.addEventListener('change', () => api.set(fhPath(`furniture.[${el.dataset.fy}].tileLocation.Y`), el.value)));
    panel.querySelectorAll('[data-fq]').forEach((el) => el.addEventListener('change', () => api.set(fhPath(`furniture.[${el.dataset.fq}].quality`), el.value)));
    panel.querySelectorAll('[data-frm]').forEach((el) => el.addEventListener('click', () => {
      const fur = P.resolve(c, fhPath('furniture'));
      const ch = fur && fur.children[+el.dataset.frm];
      if (ch && ch.parentNode) api.apply(new SDV.Command.RemoveNode(fur, ch));
    }));
    const furAdd = panel.querySelector('#fur-add');
    if (furAdd) furAdd.addEventListener('click', () => {
      const id = panel.querySelector('#fur-id').value.trim(); if (!id) return api.toast('请输入家具ID');
      api.apply(P.appendCommand(c, fhPath('furniture'), 'Object', furnitureXml(id, 21, 11)));
      api.toast('已添加家具 ID ' + id);
    });
    const wpSet = panel.querySelector('#wp-set');
    if (wpSet) wpSet.addEventListener('click', () => setAllInts(api, c, fhPath('wallPaper'), panel.querySelector('#wp-id').value));
    const flSet = panel.querySelector('#fl-set');
    if (flSet) flSet.addEventListener('click', () => setAllInts(api, c, fhPath('floor'), panel.querySelector('#fl-id').value));
    panel.querySelectorAll('[data-fridge-rm]').forEach((el) => el.addEventListener('click', () => {
      const items = P.resolve(c, fhPath('fridge.items')); if (!items) return;
      const ch = items.children[+el.dataset.fridgeRm];
      if (ch && ch.parentNode) api.apply(new SDV.Command.RemoveNode(items, ch));
    }));
    const fridgeAdd = panel.querySelector('#fridge-add');
    if (fridgeAdd) fridgeAdd.addEventListener('click', () => {
      const id = panel.querySelector('#fridge-id').value.trim(); if (!id) return api.toast('请输入物品ID');
      const items = P.resolve(c, fhPath('fridge.items')); if (!items) return api.toast('无冰箱物品容器');
      api.apply(P.appendCommand(c, fhPath('fridge.items'), 'item', `<key><Vector2><X>0</X><Y>${items.children.length}</Y></Vector2></key><value><Object><parentSheetIndex>${/^\d+$/.test(id) ? id : '0'}</parentSheetIndex><itemId>${esc(id)}</itemId><stack>1</stack><quality>0</quality></Object></value>`));
      api.toast('已加入冰箱：' + id);
    });
  }

  function setAllInts(api, c, path, val) {
    const el = P.resolve(c, path); if (!el) return api.toast('未找到');
    if (el.children.length === 0) { api.apply(P.appendCommand(c, path, 'int', String(val))); api.toast('已套用'); return; }
    const cmds = Array.from(el.children).map((ch) => new SDV.Command.Text(ch, String(val)));
    api.apply(new SDV.Command.Composite('套用', cmds));
    api.toast('已套用 ID ' + val);
  }
  function furnitureXml(id, x, y) {
    const it = SDV.itemIndex.get(String(id));
    const name = it ? (it.zh || it.en) : ('ID ' + id);
    const psi = /^\d+$/.test(String(id)) ? id : '0';
    return `<Object xsi:type="Furniture"><isLostItem>false</isLostItem><category>-9</category><hasBeenInInventory>false</hasBeenInInventory><name>${esc(name)}</name><parentSheetIndex>${psi}</parentSheetIndex><itemId>${esc(id)}</itemId><specialItem>false</specialItem><isRecipe>false</isRecipe><quality>0</quality><stack>1</stack><tileLocation><X>${x}</X><Y>${y}</Y></tileLocation><furniture_type>0</furniture_type><rotations>1</rotations><currentRotation>0</currentRotation></Object>`;
  }

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m])); }
  function trunc(s, n) { s = String(s); return s.length > n ? s.slice(0, n) + '…' : s; }

  SDV.modules.interior = { id: 'interior', title: '室内', render };
})(typeof window !== 'undefined' ? window : this);
