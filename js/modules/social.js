/* modules/social.js — M2 邻居关系（详细设计 §9）
 * 渲染 31 位 NPC 卡片：好感度(Points) 滑块 + 关系状态(Status) 下拉 + 送礼统计。
 * 数据：SaveGame.player.friendshipData.{NPC}.Friendship.{Points,Status,GiftsToday,GiftsThisWeek}
 */
(function (root) {
  const SDV = (root.SDV = root.SDV || {});
  SDV.modules = SDV.modules || {};
  const P = SDV.P;
  const HEART = SDV.HEART; // 250 点/心

  const STATUS_OPTS = ['Friend', 'Dating', 'Married', 'Divorced'];
  const STATUS_ZH = { Friend: '朋友', Dating: '恋爱中', Married: '已婚', Divorced: '离婚' };

  function pointsPath(npc) { return `SaveGame.player.friendshipData.{${npc}}.Friendship.Points`; }
  function statusPath(npc) { return `SaveGame.player.friendshipData.{${npc}}.Friendship.Status`; }
  function giftsTodayPath(npc) { return `SaveGame.player.friendshipData.{${npc}}.Friendship.GiftsToday`; }
  function giftsWeekPath(npc) { return `SaveGame.player.friendshipData.{${npc}}.Friendship.GiftsThisWeek`; }

  function heartsOf(points, max) {
    const h = Math.floor(points / HEART);
    const full = Math.min(h, max);
    return '♥'.repeat(full) + '♡'.repeat(Math.max(0, max - full));
  }

  function render(api, panel) {
    const c = api.ctx;
    const known = P.listKeys(c, 'SaveGame.player.friendshipData');
    panel.innerHTML = `
      <div class="card">
        <h3>邻居关系（M2）</h3>
        <p class="hint">共 ${known.length} 位已建立关系。拖动滑块修改好感度，下拉切换关系状态。修改即时写入并支持撤销（Ctrl+Z）。</p>
        <div class="npc-grid" id="npc-grid"></div>
      </div>`;
    const grid = panel.querySelector('#npc-grid');
    const seen = new Set();
    // 先渲染已知 NPC（存档中存在 friendshipData）
    for (const npcId of known) {
      seen.add(npcId);
      const meta = SDV.npcs.find((n) => n.id === npcId) || { id: npcId, zh: npcId, datable: false, birthday: null };
      grid.appendChild(card(api, npcId, meta, c));
    }
    // 再补未建立关系的 NPC（datable 同居者等），给出「建立关系」入口
    for (const meta of SDV.npcs) {
      if (seen.has(meta.id)) continue;
      const div = document.createElement('div');
      div.className = 'npc-card empty';
      div.innerHTML = `<div class="npc-name">${meta.zh} <span class="meta">${meta.id}</span></div>
        <div class="meta">尚未建立关系</div>
        <button class="mini" data-add="${meta.id}">建立关系</button>`;
      div.querySelector('[data-add]').addEventListener('click', () => {
        const cmd = P.addDictCommand(c, 'SaveGame.player.friendshipData',
          `<key>${meta.id}</key>`,
          `<value><Friendship><Points>0</Points><GiftsThisWeek>0</GiftsThisWeek><GiftsToday>0</GiftsToday><TalkedToToday>false</TalkedToToday><ProposalRejected>false</ProposalRejected><Status>Friend</Status><Proposer>0</Proposer><RoommateMarriage>false</RoommateMarriage></Friendship></value>`);
        api.apply(cmd);
        api.toast(`已与 ${meta.zh} 建立关系`);
      });
      grid.appendChild(div);
    }
  }

  function card(api, npcId, meta, c) {
    const div = document.createElement('div');
    div.className = 'npc-card' + (meta.datable ? ' datable' : '');
    const points = SDV.U.num(P.getText(c, pointsPath(npcId)), 0);
    const status = P.getText(c, statusPath(npcId)) || 'Friend';
    const gToday = P.getText(c, giftsTodayPath(npcId));
    const gWeek = P.getText(c, giftsWeekPath(npcId));
    const max = meta.datable ? 14 : 10; // 可恋爱对象最高 14 心（含婚礼后）
    const pointsMax = max * HEART;
    const birthday = meta.birthday ? `${seasonZh(meta.birthday.season)}${meta.birthday.day}日` : '—';
    div.innerHTML = `
      <div class="npc-head">
        <span class="npc-name">${meta.zh} <span class="meta">${meta.id}</span></span>
        ${meta.datable ? '<span class="badge love">♥ 可恋爱</span>' : ''}
      </div>
      <div class="npc-meta">生日 ${birthday} · 住址 ${meta.home || '—'}</div>
      <div class="npc-hearts">${heartsOf(points, max)} <span class="meta">${points} 点</span></div>
      <div class="row tight">
        <input type="range" min="0" max="${pointsMax}" step="50" value="${points}" data-pts="${npcId}">
        <input type="number" class="mini-num" min="0" max="${pointsMax}" value="${points}" data-ptn="${npcId}">
      </div>
      <div class="row tight">
        <label>状态</label>
        <select data-st="${npcId}">
          ${STATUS_OPTS.map((s) => `<option value="${s}" ${s === status ? 'selected' : ''}>${STATUS_ZH[s]}</option>`).join('')}
        </select>
      </div>
      <div class="npc-meta">今日送礼 ${gToday || 0} · 本周送礼 ${gWeek || 0}</div>`;

    const slider = div.querySelector('[data-pts]');
    const num = div.querySelector('[data-ptn]');
    slider.addEventListener('input', () => { num.value = slider.value; });
    slider.addEventListener('change', () => {
      api.apply(P.setCommand(c, pointsPath(npcId), slider.value));
      api.toast(`${meta.zh} 好感度 → ${slider.value}`);
    });
    num.addEventListener('change', () => {
      const v = Math.max(0, Math.min(pointsMax, SDV.U.num(num.value)));
      api.apply(P.setCommand(c, pointsPath(npcId), v));
    });
    div.querySelector('[data-st]').addEventListener('change', (e) => {
      api.apply(P.setCommand(c, statusPath(npcId), e.target.value));
      api.toast(`${meta.zh} 关系 → ${STATUS_ZH[e.target.value]}`);
    });
    return div;
  }

  function seasonZh(s) { const m = SDV.enums.SEASONS.find((x) => x.v === s); return m ? m.zh : s; }

  SDV.modules.social = { id: 'social', title: '关系', render };
})(typeof window !== 'undefined' ? window : this);
