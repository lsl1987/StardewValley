/* modules/player.js — M1 人物属性（详细设计 §8）
 * 卡片：财富状态 / 技能经验 / 职业技能(V07/V08 一键修复) / 外观 / 背包
 */
(function (root) {
  const SDV = (root.SDV = root.SDV || {});
  SDV.modules = SDV.modules || {};
  const P = SDV.P, U = SDV.U;

  // 背包物品字段路径
  function itemField(i, field) { return `SaveGame.player.items.[${i}].${field}`; }

  function render(api, panel) {
    const c = api.ctx;
    panel.innerHTML = `
      <div class="card" id="summary"></div>
      ${wealthCard(c, api)}
      ${skillsCard(c, api)}
      ${professionCard(c, api)}
      ${appearanceCard(c, api)}
      ${inventoryCard(c, api)}`;
    // 摘要（由 app.renderSummary 写入后，这里再补一次确保存在）
    api.softRefresh();
    bindPlayer(api, panel, c);
  }

  // ---------- 财富与状态 ----------
  function wealthCard(c, api) {
    const f = (p, hint) => `<div class="row"><label>${LABEL[p]}</label><input id="${'w_' + p}" data-path="${p}" type="number" value="${P.getText(c, p)}">${hint ? `<span class="hint">${hint}</span>` : ''}</div>`;
    return `<div class="card"><h3>财富与状态</h3>
      ${f('SaveGame.player.money', '≤ ' + U.MONEY_MAX)}
      ${f('SaveGame.player.qiGems', '齐钻')}
      ${f('SaveGame.player.clubCoins', '赌场币')}
      ${f('SaveGame.player.stamina', '当前体力')}
      ${f('SaveGame.player.maxStamina', '≤ ' + U.STAMINA_MAX)}
      ${f('SaveGame.player.maxHealth', '生命上限')}
    </div>`;
  }

  // ---------- 技能与经验 ----------
  function skillsCard(c, api) {
    const sk = SDV.enums.SKILLS;
    const rows = sk.map((s) => {
      const lvl = P.getText(c, `SaveGame.player.${SKILL_FIELD[s.id]}`);
      const xp = P.getText(c, `SaveGame.player.experiencePoints.[${s.id}]`) || '0';
      return `<div class="row"><label>${s.zh}（${s.en}）</label>
        <input class="mini-num" type="number" min="0" max="10" value="${lvl}" data-skill="${s.id}">
        <span class="hint">经验</span><input class="mini-num" type="number" min="0" value="${xp}" data-xp="${s.id}"></div>`;
    }).join('');
    return `<div class="card"><h3>技能与经验</h3>${rows}
      <div class="meta">经验数组第 5 项（index 5）为运气，游戏不可升级，仅展示。</div></div>`;
  }
  const SKILL_FIELD = ['farmingLevel', 'fishingLevel', 'foragingLevel', 'miningLevel', 'combatLevel'];

  // ---------- 职业技能 ----------
  function professionCard(c, api) {
    const ids = new Set(SDV.validate.getProfessionIds(c));
    const groups = SDV.enums.SKILLS.map((sk) => {
      const l5 = SDV.enums.PROFESSIONS.filter((p) => p.skill === sk.id && p.tier === 5);
      const branches = {};
      l5.forEach((b) => { branches[b.id] = SDV.enums.PROFESSIONS.filter((p) => p.skill === sk.id && p.tier === 10 && p.parent === b.id); });
      const chips = (arr) => arr.map((p) =>
        `<button class="chip ${ids.has(p.id) ? 'on' : ''}" data-pro="${p.id}" title="ID ${p.id}">${p.name}</button>`).join('');
      const l5html = `<div class="chip-row"><span class="chip-label">5级</span>${chips(l5)}</div>`;
      const l10html = l5.map((b) => `<div class="chip-row sub"><span class="chip-label">↳ ${b.name}</span>${chips(branches[b.id])}</div>`).join('');
      return `<div class="prof-group"><div class="prof-skill">${sk.zh}</div>${l5html}${l10html}</div>`;
    }).join('');
    const issues = SDV.validate.validateProfessions(c);
    const issueHtml = issues.length
      ? `<div class="issues">${issues.map((i) => `<div class="item ${i.level}"><b>[${i.label}]</b> ${i.message}</div>`).join('')}</div>
         <button class="primary mini" id="fix-pro">一键修复（移除冲突/缺前置的职业）</button>`
      : `<div class="empty">职业一致性校验通过 ✅</div>`;
    return `<div class="card"><h3>职业技能（V07/V08）</h3>${groups}${issueHtml}</div>`;
  }

  // ---------- 外观 ----------
  function appearanceCard(c, api) {
    const fields = ['hair', 'skin', 'shirt', 'facialHair', 'accessory', 'hairColor', 'pantsColor', 'shoeColor'];
    const rows = fields.map((f) =>
      `<div class="row"><label>${f}</label><input id="${'a_' + f}" value="${esc(P.getText(c, 'SaveGame.player.' + f))}"></div>`).join('');
    return `<div class="card"><h3>外观</h3>${rows}<div class="meta">颜色字段（如 pantsColor）为大整数 PackedValue，修改需谨慎。</div></div>`;
  }

  // ---------- 背包 ----------
  function inventoryCard(c, api) {
    const inv = P.resolve(c, 'SaveGame.player.items');
    const n = inv ? inv.children.length : 0;
    let slots = '';
    for (let i = 0; i < n; i++) {
      const name = P.getText(c, itemField(i, 'name')) || P.getText(c, itemField(i, 'itemId')) || '(未知)';
      const stack = P.getText(c, itemField(i, 'stack')) || '1';
      const qual = P.getText(c, itemField(i, 'quality')) || '0';
      slots += `<div class="slot" data-i="${i}">
        <div class="slot-name" title="${esc(name)}">${esc(trunc(name, 14))}</div>
        <div class="slot-row"><label>数量</label><input class="mini-num" type="number" min="0" max="${U.STACK_MAX}" value="${stack}" data-stack="${i}"></div>
        <div class="slot-row"><label>品质</label>
          <select data-qual="${i}">${QUAL_OPTS.map((q) => `<option value="${q.v}" ${String(q.v) === qual ? 'selected' : ''}>${q.zh}</option>`).join('')}</select>
          <button class="mini danger" data-rm="${i}" title="移除该物品">✕</button>
        </div>
      </div>`;
    }
    return `<div class="card"><h3>背包（${n} 格）</h3>
      <div class="inv-grid">${slots}</div>
      <div class="meta">增删物品会改动存档结构，保存前请确认。下方按物品 ID 追加一个 Object 类物品：</div>
      <div class="row tight"><input id="add-id" class="mini-num" placeholder="物品ID" style="width:90px"><button class="mini" id="add-item">追加物品</button></div>
    </div>`;
  }
  const QUAL_OPTS = [{ v: 0, zh: '普通' }, { v: 1, zh: '银' }, { v: 2, zh: '金' }, { v: 4, zh: '铱' }];

  // ---------- 事件绑定 ----------
  function bindPlayer(api, panel, c) {
    // 财富（用 data-path 选择，避免 id 含点号导致 querySelector('#...') 失效）
    ['money', 'qiGems', 'clubCoins', 'stamina', 'maxStamina', 'maxHealth'].forEach((k) => {
      const el = panel.querySelector(`[data-path="SaveGame.player.${k}"]`);
      if (el) el.addEventListener('change', () => api.set('SaveGame.player.' + k, el.value));
    });
    // 技能等级 + 经验
    panel.querySelectorAll('[data-skill]').forEach((el) => {
      el.addEventListener('change', () => api.set(`SaveGame.player.${SKILL_FIELD[+el.dataset.skill]}`, el.value));
    });
    panel.querySelectorAll('[data-xp]').forEach((el) => {
      el.addEventListener('change', () => api.set(`SaveGame.player.experiencePoints.[${el.dataset.xp}]`, el.value));
    });
    // 职业切换
    panel.querySelectorAll('[data-pro]').forEach((btn) => {
      btn.addEventListener('click', () => toggleProfession(api, c, +btn.dataset.pro));
    });
    const fixBtn = panel.querySelector('#fix-pro');
    if (fixBtn) fixBtn.addEventListener('click', () => fixProfessions(api, c));
    // 外观
    ['hair', 'skin', 'shirt', 'facialHair', 'accessory', 'hairColor', 'pantsColor', 'shoeColor'].forEach((f) => {
      const el = panel.querySelector('#a_' + f);
      if (el) el.addEventListener('change', () => api.set('SaveGame.player.' + f, el.value));
    });
    // 背包
    panel.querySelectorAll('[data-stack]').forEach((el) => el.addEventListener('change', () => api.set(itemField(+el.dataset.stack, 'stack'), el.value)));
    panel.querySelectorAll('[data-qual]').forEach((el) => el.addEventListener('change', () => api.set(itemField(+el.dataset.qual, 'quality'), el.value)));
    panel.querySelectorAll('[data-rm]').forEach((el) => el.addEventListener('click', () => {
      const i = +el.dataset.rm; const item = P.resolve(c, `SaveGame.player.items.[${i}]`);
      if (item && item.parentNode) api.apply(new SDV.Command.RemoveNode(item.parentNode, item));
    }));
    const addBtn = panel.querySelector('#add-item');
    if (addBtn) addBtn.addEventListener('click', () => {
      const id = panel.querySelector('#add-id').value.trim();
      if (!id) return api.toast('请输入物品 ID');
      const it = SDV.itemIndex.get(id) || SDV.itemIndex.get(String(id));
      const name = it ? (it.zh || it.en) : ('ID ' + id);
      const psi = /^\d+$/.test(id) ? id : '0';
      const xml = `<Item xsi:type="Object"><name>${esc(name)}</name><parentSheetIndex>${psi}</parentSheetIndex><stack>1</stack><quality>0</quality><itemId>${esc(id)}</itemId></Item>`;
      api.apply(P.appendCommand(c, 'SaveGame.player.items', 'Item', xml));
      api.toast('已追加：' + name);
    });
  }

  function toggleProfession(api, c, id) {
    const ids = SDV.validate.getProfessionIds(c);
    if (ids.includes(id)) {
      const el = P.resolve(c, 'SaveGame.player.professions');
      for (const ch of el.children) if (ch.tagName === 'int' && U.num(ch.textContent) === id) { api.apply(new SDV.Command.RemoveNode(el, ch)); break; }
      api.toast('已移除职业 ID ' + id);
    } else {
      api.apply(P.appendCommand(c, 'SaveGame.player.professions', 'int', String(id)));
      api.toast('已添加职业：' + (SDV.enums.PROFESSIONS.find((p) => p.id === id) || {}).name);
    }
  }

  // V07/V08 一键修复：移除同技能多 5 级、多 10 级、缺失前置的 10 级职业
  function fixProfessions(api, c) {
    const el = P.resolve(c, 'SaveGame.player.professions');
    const cur = SDV.validate.getProfessionIds(c);
    const PRO = SDV.enums.PROFESSIONS;
    const toRemove = new Set();
    for (let skill = 0; skill < 5; skill++) {
      const L5 = PRO.filter((p) => p.skill === skill && p.tier === 5 && cur.includes(p.id));
      for (let k = 1; k < L5.length; k++) toRemove.add(L5[k].id); // 保留第一个
      const chosen = L5[0] || null;
      const L10 = PRO.filter((p) => p.skill === skill && p.tier === 10 && cur.includes(p.id));
      for (let k = 1; k < L10.length; k++) toRemove.add(L10[k].id);
      for (const p of L10) if (!chosen || p.parent !== chosen.id) toRemove.add(p.id);
    }
    if (!toRemove.size) { api.toast('无需修复'); return; }
    const cmds = [];
    for (const ch of Array.from(el.children)) if (ch.tagName === 'int' && toRemove.has(U.num(ch.textContent))) cmds.push(new SDV.Command.RemoveNode(el, ch));
    api.apply(new SDV.Command.Composite('修复职业一致性', cmds));
    api.toast('已移除 ' + toRemove.size + ' 个冲突职业');
  }

  const LABEL = {
    'SaveGame.player.money': '金币', 'SaveGame.player.qiGems': '齐钻', 'SaveGame.player.clubCoins': '赌场币',
    'SaveGame.player.stamina': '当前体力', 'SaveGame.player.maxStamina': '体力上限', 'SaveGame.player.maxHealth': '生命上限',
  };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m])); }
  function trunc(s, n) { s = String(s); return s.length > n ? s.slice(0, n) + '…' : s; }

  SDV.modules.player = { id: 'player', title: '人物', render };
})(typeof window !== 'undefined' ? window : this);
