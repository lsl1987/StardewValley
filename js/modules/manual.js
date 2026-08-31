/* modules/manual.js — M6 物品速查手册（详细设计 §12）
 * 只读参考工具：不依赖打开存档即可查询（noSave 模块）。
 * 支持：ID / 中文名 / 英文名 检索 + 分类筛选 chips + 结果计数。
 * 导入游戏数据后（Q7）可检索到更多物品；导入项覆盖内置同名。
 */
(function (root) {
  const SDV = (root.SDV = root.SDV || {});
  SDV.modules = SDV.modules || {};

  let filterCat = '全部';

  function hashColor(id) {
    let h = 0; const s = String(id);
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360;
    return `hsl(${h},45%,42%)`;
  }

  function render(api, panel) {
    const cats = (SDV.itemCategories || []).filter((c) => c && c !== '');
    filterCat = cats.includes(filterCat) || filterCat === '全部' ? filterCat : '全部';
    const chips = ['全部', ...cats].map((c) =>
      `<span class="chip ${c === filterCat ? 'on' : ''}" data-cat="${esc(c)}">${esc(c)}</span>`).join('');
    panel.innerHTML = `
      <div class="card">
        <h3>物品速查手册（M6）</h3>
        <input id="manual-search" placeholder="输入物品ID（如 645）、中文名（如 铱）或英文名（如 sprinkler）…">
        <div id="manual-cats" class="chip-row" style="margin:10px 0">${chips}</div>
        <div id="manual-count" class="meta"></div>
        <div id="manual-results"></div>
        <div class="meta" style="margin-top:12px">内置 ${SDV.itemsBuiltinCount || (SDV.items || []).length} 条 · 已导入 ${SDV.itemsImportedCount || 0} 条（导入项覆盖内置）。
          正版游戏数据位于 <code>Content/Data</code> 下、默认是 <b>.xnb</b> 压缩包，需用 xnbcli / StardewXnbHack 解包成 .json 后，点工具栏「导入游戏目录」扩充（支持解包后的「Content (unpacked)」目录）。</div>
      </div>`;
    const box = panel.querySelector('#manual-results');
    const search = panel.querySelector('#manual-search');
    const countEl = panel.querySelector('#manual-count');
    function run(q) {
      q = (q || '').trim();
      let base = SDV.items || [];
      if (filterCat !== '全部') base = base.filter((it) => it.category === filterCat);
      let res;
      if (!q) res = base;
      else if (/^\d+$/.test(q)) res = base.filter((it) => String(it.id).includes(q));
      else if (/[一-鿿]/.test(q)) res = base.filter((it) => (it.zh || '').includes(q));
      else res = base.filter((it) => (it.en || '').toLowerCase().includes(q.toLowerCase()));
      countEl.textContent = `命中 ${res.length} 条` + (filterCat !== '全部' ? `（分类：${filterCat}）` : '');
      if (!res.length) { box.innerHTML = '<div class="empty">未找到匹配物品</div>'; return; }
      box.innerHTML = res.slice(0, 60).map((it) => `
        <div class="result">
          <div class="icon" style="background:${hashColor(it.id)}">${(it.zh || it.en || '?').slice(0, 1)}</div>
          <div>
            <div class="name">${it.zh || it.en} ${it.en ? `<span class="meta">(${it.en})</span>` : ''}</div>
            <div class="meta">ID ${it.id} · 分类 ${it.category || '—'} · 类型 ${it.type || '—'}</div>
            <div class="meta">售价 ${it.price != null ? it.price + 'g' : '—'} · 堆叠上限 ${it.stackMax != null ? it.stackMax : '—'}${it.edibility != null ? ' · 可食性 ' + it.edibility : ''}</div>
            ${it.description ? `<div class="meta">${it.description}</div>` : ''}
          </div>
        </div>`).join('');
    }
    search.addEventListener('input', (e) => run(e.target.value));
    panel.querySelectorAll('#manual-cats .chip').forEach((ch) => ch.addEventListener('click', () => {
      filterCat = ch.dataset.cat;
      panel.querySelectorAll('#manual-cats .chip').forEach((x) => x.classList.toggle('on', x.dataset.cat === filterCat));
      run(search.value);
    }));
    run('');
  }

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m])); }

  // noSave：无需打开存档即可查询
  SDV.modules.manual = { id: 'manual', title: '手册', noSave: true, render };
})(typeof window !== 'undefined' ? window : this);
