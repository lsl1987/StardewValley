/*!
 * 贴图坐标校准面板
 *
 * 用途：本编辑器渲染农场用的 tilesheet 坐标（草/路/水/作物/树/栅栏 在原始
 *       sheets 上的 row/col）为 SDV 1.6 社区资料估算值，可能与你本机游戏版本
 *       略有偏差。本面板让你在「已加载真实 tilesheet」的前提下，直接在网格里
 *       点中正确瓦片，把坐标写入 localStorage，从而 100% 还原、且无需改代码。
 *
 * 使用：工具栏「📐 校准贴图」→ 选目标类型 → 选对应 sheet（自动推荐）→ 点中瓦片。
 */
(function (SDV) {
  'use strict';

  const TILE = 16;
  const SCALE = 2; // 探针里每个 tile 渲染的像素

  // 目标类型清单（id 与 tile_coords.js 的 OVERRIDES key 对应）
  const GROUND = [
    { id: 'ground.GRASS_SPRING', label: '草（四季通用）', multi: ['GRASS_SPRING', 'GRASS_SUMMER', 'GRASS_FALL', 'GRASS_WINTER'] },
    { id: 'ground.GRASS_FLOWER_W', label: '草丛·白花' },
    { id: 'ground.GRASS_FLOWER_Y', label: '草丛·黄花' },
    { id: 'ground.GRASS_FLOWER_P', label: '草丛·紫花' },
    { id: 'ground.GRASS_FLOWER_R', label: '草丛·红花' },
    { id: 'ground.HOEDIRT_DRY', label: '耕地·干' },
    { id: 'ground.HOEDIRT_WET', label: '耕地·湿' },
    { id: 'ground.HOEDIRT_FERT', label: '耕地·施肥' },
    { id: 'ground.WATER_MID', label: '水' },
    { id: 'ground.PATH_WOOD', label: '小路·木' },
    { id: 'ground.PATH_STONE', label: '小路·石' },
    { id: 'ground.PATH_COBBLE', label: '小路·鹅卵石' },
    { id: 'ground.PATH_GRAVEL', label: '小路·砾石' },
    { id: 'ground.PATH_CRYSTAL', label: '小路·水晶' },
    { id: 'ground.SAND', label: '沙地' },
    { id: 'ground.CLIFF', label: '悬崖/石墙' },
    { id: 'ground.STONE', label: '散落石头' },
    { id: 'ground.WEED', label: '杂草' },
    { id: 'ground.TWIG', label: '树枝' },
    { id: 'ground.STUMP', label: '树桩' },
    { id: 'ground.MUSHROOM', label: '蘑菇' },
    { id: 'ground.GRASS_TUFT', label: '草簇' },
  ];
  const CROPS = [
    { id: 'crop.486', label: '玉米(486)' },
    { id: 'crop.489', label: '南瓜(489)' },
    { id: 'crop.482', label: '辣椒(482)' },
    { id: 'crop.488', label: '洋蓟(488)' },
    { id: 'crop.472', label: '萝卜(472)' },
    { id: 'crop.474', label: '花椰菜(474)' },
    { id: 'crop.475', label: '土豆(475)' },
    { id: 'crop.480', label: '番茄(480)' },
    { id: 'crop.481', label: '蓝莓(481)' },
    { id: 'crop.490', label: '白菜(490)' },
    { id: 'crop.491', label: '山药(491)' },
    { id: 'crop.492', label: '蔓越莓(492)' },
    { id: 'crop.493', label: '甜菜(493)' },
    { id: 'crop.495', label: '小麦(495)' },
  ];
  const TREES = [
    { id: 'tree.1', label: '橡树(1)' },
    { id: 'tree.2', label: '枫树(2)' },
    { id: 'tree.3', label: '松树(3)' },
  ];
  const FENCES = [
    { id: 'fence.Wood', label: '木栅栏' },
    { id: 'fence.Stone', label: '石栅栏' },
    { id: 'fence.Iron', label: '铁栅栏' },
    { id: 'fence.Hardwood', label: '硬木栅栏' },
    { id: 'fence.Gem', label: '宝石栅栏' },
  ];

  let el = {};

  function sheetForTarget(t) {
    if (!t) return null;
    if (t.id.indexOf('crop.') === 0) return 'TileSheets/crops.xnb';
    if (t.id.indexOf('tree.') === 0) return 'TileSheets/spring_trees.xnb';
    if (t.id.indexOf('fence.') === 0) return 'TileSheets/fences.xnb';
    if (t.id.indexOf('ground.') === 0) return 'TileSheets/outdoors.xnb';
    return null;
  }

  function allTargets() { return GROUND.concat(CROPS, TREES, FENCES); }
  function currentTarget() {
    const v = el.target && el.target.value;
    return allTargets().find((t) => t.id === v) || null;
  }

  function renderGrid() {
    const rel = el.sheet && el.sheet.value;
    const img = SDV.tilesheets && rel ? SDV.tilesheets.get(rel) : null;
    const ctx = el.canvas.getContext('2d');
    if (!img || !img.naturalWidth) {
      el.canvas.width = 480; el.canvas.height = 64;
      ctx.clearRect(0, 0, 480, 64);
      ctx.fillStyle = '#9aa0a6'; ctx.font = '14px sans-serif';
      ctx.fillText('该贴图尚未加载（请先点「🎨 加载游戏贴图」并选择 Content 目录）', 10, 38);
      return;
    }
    const cols = Math.floor(img.naturalWidth / TILE);
    const rows = Math.floor(img.naturalHeight / TILE);
    el.canvas.width = cols * TILE * SCALE;
    el.canvas.height = rows * TILE * SCALE;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, el.canvas.width, el.canvas.height);
    ctx.drawImage(img, 0, 0, el.canvas.width, el.canvas.height);
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1;
    for (let c = 0; c <= cols; c++) { ctx.beginPath(); ctx.moveTo(c * TILE * SCALE, 0); ctx.lineTo(c * TILE * SCALE, el.canvas.height); ctx.stroke(); }
    for (let r = 0; r <= rows; r++) { ctx.beginPath(); ctx.moveTo(0, r * TILE * SCALE); ctx.lineTo(el.canvas.width, r * TILE * SCALE); ctx.stroke(); }
    // 高亮当前目标已设坐标
    const t = currentTarget();
    if (t) {
      const pts = [];
      if (t.multi) t.multi.forEach((k) => { const o = SDV.tileCoords.OVERRIDES['ground.' + k]; if (o) pts.push(o); });
      else { const o = SDV.tileCoords.OVERRIDES[t.id]; if (o) pts.push(o); }
      ctx.strokeStyle = '#ff3b30'; ctx.lineWidth = 2;
      pts.forEach((p) => {
        const rr = (p && p.row != null) ? p.row : 0;
        const cc = (p && p.col != null) ? p.col : 0;
        ctx.strokeRect(cc * TILE * SCALE, rr * TILE * SCALE, TILE * SCALE, TILE * SCALE);
      });
    }
  }

  function onClick(e) {
    const rel = el.sheet.value;
    const img = SDV.tilesheets && SDV.tilesheets.get(rel);
    if (!img || !img.naturalWidth) return;
    const rect = el.canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (el.canvas.width / rect.width);
    const y = (e.clientY - rect.top) * (el.canvas.height / rect.height);
    const col = Math.floor(x / (TILE * SCALE));
    const row = Math.floor(y / (TILE * SCALE));
    const t = currentTarget();
    if (!t) return;
    if (t.multi) {
      t.multi.forEach((k) => SDV.tileCoords.setOverride('ground.' + k, { row, col }));
    } else if (t.id.indexOf('ground.') === 0) {
      SDV.tileCoords.setOverride(t.id, { row, col });
    } else {
      SDV.tileCoords.setOverride(t.id, { row }); // 作物/树/栅栏只校准行
    }
    el.status.textContent = '✅ 已设置「' + t.label + '」→ ' + rel + '  (col=' + col + ', row=' + row + ')';
    renderGrid();
    if (SDV.app && SDV.app.refresh) SDV.app.refresh();
  }

  function populateSheets() {
    if (!el.sheet) return;
    const keys = SDV.tilesheets && SDV.tilesheets._cache ? Array.from(SDV.tilesheets._cache.keys()) : [];
    if (!keys.length) { el.sheet.innerHTML = '<option value="">（未加载贴图）</option>'; return; }
    el.sheet.innerHTML = keys.map((k) => '<option value="' + k + '">' + k + '</option>').join('');
    const t = currentTarget();
    const sug = sheetForTarget(t);
    if (sug && keys.indexOf(sug) >= 0) el.sheet.value = sug;
  }

  function build() {
    const root = document.createElement('div');
    root.id = 'calibOverlay';
    root.className = 'overlay';
    root.innerHTML =
      '<div class="overlay-card">' +
        '<div class="overlay-head"><span>📐 贴图坐标校准（点击正确瓦片即可 100% 还原）</span>' +
        '<button id="calibClose" class="overlay-x" title="关闭">✕</button></div>' +
        '<div class="overlay-body">' +
          '<div class="calib-row">' +
            '<label>目标类型<select id="calibTarget">' +
              '<optgroup label="地形 / 地面">' + GROUND.map((t) => '<option value="' + t.id + '">' + t.label + '</option>').join('') + '</optgroup>' +
              '<optgroup label="作物（行）">' + CROPS.map((t) => '<option value="' + t.id + '">' + t.label + '</option>').join('') + '</optgroup>' +
              '<optgroup label="树（行）">' + TREES.map((t) => '<option value="' + t.id + '">' + t.label + '</option>').join('') + '</optgroup>' +
              '<optgroup label="栅栏（行）">' + FENCES.map((t) => '<option value="' + t.id + '">' + t.label + '</option>').join('') + '</optgroup>' +
            '</select></label>' +
            '<label>贴图 sheet<select id="calibSheet"></select></label>' +
            '<button id="calibReset" class="ghost">清除本类校准</button>' +
          '</div>' +
          '<div class="calib-hint">① 选「目标类型」→ ② 选对应 sheet（已自动推荐，如草选 *_outdoors、作物选 crops、树选 *_trees、栅栏选 fences）→ ③ 在下方网格点中正确瓦片。坐标存入 localStorage，刷新不丢。</div>' +
          '<div class="calib-grid-wrap"><canvas id="calibCanvas"></canvas></div>' +
          '<div id="calibStatus" class="calib-status">未设置</div>' +
        '</div>' +
      '</div>';
    document.body.appendChild(root);
    el.root = root;
    el.target = root.querySelector('#calibTarget');
    el.sheet = root.querySelector('#calibSheet');
    el.canvas = root.querySelector('#calibCanvas');
    el.status = root.querySelector('#calibStatus');
    root.querySelector('#calibClose').addEventListener('click', close);
    root.addEventListener('click', (e) => { if (e.target === root) close(); });
    el.target.addEventListener('change', () => {
      const t = currentTarget();
      const sug = sheetForTarget(t);
      if (sug && Array.prototype.some.call(el.sheet.options, (o) => o.value === sug)) el.sheet.value = sug;
      renderGrid();
    });
    el.sheet.addEventListener('change', renderGrid);
    el.canvas.addEventListener('click', onClick);
    root.querySelector('#calibReset').addEventListener('click', () => {
      const t = currentTarget();
      if (!t) return;
      const ids = t.multi ? t.multi.map((k) => 'ground.' + k) : [t.id];
      ids.forEach((id) => SDV.tileCoords.clearOverride(id));
      el.status.textContent = '🧹 已清除「' + t.label + '」的校准';
      renderGrid();
      if (SDV.app && SDV.app.refresh) SDV.app.refresh();
    });
  }

  function open() {
    if (!el.root) build();
    el.root.classList.add('show');
    populateSheets();
    renderGrid();
  }
  function close() { if (el.root) el.root.classList.remove('show'); }

  SDV.calibrate = { open, close };
})(window.SDV);
