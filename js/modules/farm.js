/* modules/farm.js — M4 农场地图规划器（参考 stardewdesigner.com/editor，详细设计 §11）
 * 渲染 Farm 地点 80×65 网格，分层（地形/作物/物品/建筑/网格/覆盖/标签）可开关。
 * 交互：缩放（滑块+滚轮）、拖拽平移/滚动平移（查看工具下）、点击/拖拽编辑；
 *       右侧检视面板 + 快捷操作（令此格成熟/浇水/移除）；批量「全部作物成熟」「全部耕地浇水」；
 *       PNG 导出。所有写回经 PatchEngine，保持可撤销 + 字节级往返（P1）。
 * 兼容性：canvas 2D 不可用时（如 jsdom 测试）仅跳过绘制，不报错；绝不调用 HTMLCollection.forEach（无该方法）。
 */
(function (root) {
  const SDV = (root.SDV = root.SDV || {});
  SDV.modules = SDV.modules || {};
  const P = SDV.P, U = SDV.U;
  const TILE = 16; // 1 格 = 16px @ scale=1
  const W = SDV.FARM_W, H = SDV.FARM_H;

  // 模块级 UI 状态（render 重建后保留）
  const M = {
    tool: 'view', itemId: '430', terr: 'Grass',
    selTile: null, selBuilding: -1,
    layers: { base: true, terr: true, crops: true, obj: true, bld: true, grid: false, coverage: false, labels: false },
    view: { scale: 1 },
    reference: { image: null, alpha: 0.5, diff: null },
  };

  const FARM = 'SaveGame.locations.[@name=Farm]';
  const farmPath = (s) => `${FARM}.${s}`;

  // 配色
  const TERR = {
    Grass: '#5a9e3f', HoeDirt: '#7a5230', Water: '#2f6bf0', Flooring: '#9a9488',
    Tree: '#234d18', FruitTree: '#356b22', Bush: '#2f5a25', Stump: '#5a4326',
    Quartz: '#cfd8e0', Stone: '#6b7079', Weeds: '#6f8f3a', default: '#454035',
  };
  const CROP_COLORS = ['#3f7d2e', '#4f9a37', '#5fb543', '#74c857', '#8fd96a'];
  const BUILDING_COLOR = {
    Farmhouse: '#caa15a', Barn: '#b06a3a', Coop: '#c98a4a', Silo: '#8a8f98',
    Well: '#3f7fae', Mill: '#b89b5a', Pond: '#3f9fae', Greenhouse: '#5fae6a',
    Obelisk: '#8a5fd0', Tractor: '#7a7f88', Slime: '#6fae3a', default: '#9aa0aa',
  };
  const BUILDING_ZH = {
    Farmhouse: '农舍', GreenhouseBuilding: '温室', Greenhouse: '温室', ShippingBin: '出货箱', 'Shipping Bin': '出货箱',
    PetBowl: '宠物碗', 'Pet Bowl': '宠物碗', Barn: '畜棚', 'Big Barn': '大型畜棚', 'Deluxe Barn': '豪华畜棚',
    Coop: '鸡舍', 'Big Coop': '大型鸡舍', 'Deluxe Coop': '豪华鸡舍', Silo: '筒仓', Shed: '小屋', 'Big Shed': '大型小屋',
    Stable: '马厩', Well: '水井', Mill: '磨坊', 'Slime Hutch': '史莱姆屋', FishPond: '鱼塘', 'Fish Pond': '鱼塘',
    'Gold Clock': '黄金时钟', 'Earth Obelisk': '大地方尖碑', 'Water Obelisk': '水之方尖碑', 'Desert Obelisk': '沙漠方尖碑', 'Island Obelisk': '姜岛方尖碑',
  };
  // 洒水器覆盖半径（格）：basic=正交4格 / quality=3x3 / iridium=7x7
  const SPRINKLERS = { '599': 1, '621': 1, '645': 3 };
  const SCARECROW_IDS = new Set(['8', '(O)8']);

  // ---------- Sprite 资产（AI 生成 32x32，见 data/tiles.js）----------
  // 游戏类型 -> sprite id 映射（缺失则走色块+emoji 兜底）
  const CROP_SEED_TO_SPRITE = {
    '482': 'crop_pepper', '488': 'crop_eggplant', '489': 'crop_corn', '491': 'crop_grape',
    '493': 'crop_sunflower', '490': 'crop_cauliflower', '486': 'crop_parsnip', '492': 'crop_potato',
    '494': 'crop_tomato', '495': 'crop_blueberry', '262': 'crop_wheat',
  };
  const TREE_TYPE_TO_SPRITE = { '1': 'tree_oak', '2': 'tree_maple', '3': 'tree_pine', '5': 'tree_bush', '4': 'tree_oak', '6': 'tree_oak', '7': 'tree_bush' };
  const BUILDING_SPRITE = {
    Farmhouse: 'bld_farmhouse', Greenhouse: 'bld_greenhouse', Barn: 'bld_barn', 'Big Barn': 'bld_barn',
    'Deluxe Barn': 'bld_barn', Coop: 'bld_coop', 'Big Coop': 'bld_coop', 'Deluxe Coop': 'bld_coop',
    Silo: 'bld_silo', Shed: 'bld_shed', 'Big Shed': 'bld_shed', Stable: 'bld_stable', Well: 'bld_well', Cabin: 'bld_cabin',
    'Shipping Bin': 'bld_shippingbin', 'Pet Bowl': 'bld_petbowl', 'Slime Hutch': 'bld_slimehutch',
    Mill: 'bld_shed', FishPond: 'terr_water', 'Earth Obelisk': 'bld_cabin', 'Water Obelisk': 'bld_cabin',
    'Desert Obelisk': 'bld_cabin', 'Island Obelisk': 'bld_cabin', 'Gold Clock': 'bld_cabin',
    'Fish Pond': 'bld_fishpond', 'Pathoschild.TractorMod_Stable': 'bld_tractorstable',
    TractorMod_Stable: 'bld_tractorstable',
  };
  const OBJ_SPRITE = {
    '8': 'obj_scarecrow', '(O)8': 'obj_scarecrow',
    '599': 'obj_sprinkler', '621': 'obj_sprinkler', '645': 'obj_sprinkler',
  };
  const imgCache = {};
  // 烘焙好的原生 Farm 整图（assets/layouts/），参照 stardew-valley-designer：
  // 静态地图结构（地面/水域/山体/原生道路/崖壁遮挡）一次性烘焙成 bg/fg，运行时只叠加存档实体。
  // 这样即使不加载游戏 tilesheet，底图也是像素级原版，而不是色块或 AI 精灵。
  const layoutCache = {};
  const LAYOUT_FARM_NAMES = ['standard', 'riverland', 'forest', 'hill-top', 'wilderness', 'four-corners', 'meadowlands'];
  function farmLayoutName(c) {
    const which = U.num(P.childText(c.doc.documentElement, 'whichFarm'), 0);
    return LAYOUT_FARM_NAMES[which] || 'standard';
  }
  function layoutImage(kind, c) {
    const season = getCurrentSeason(c) || 'spring';
    const name = farmLayoutName(c);
    const key = `farm-${name}-${season}-${kind}`;
    if (!(key in layoutCache)) {
      const img = new Image();
      img.src = `assets/layouts/${key}.png`;
      layoutCache[key] = img;
      img.onload = () => { if (currentPanel && currentCtx) drawCanvas(currentPanel, currentCtx); };
      img.onerror = () => { layoutCache[key] = null; };
    }
    const img = layoutCache[key];
    return (img && img.complete && img.naturalWidth) ? img : null;
  }
  let currentPanel = null;
  function drawSprite(ctx2d, id, X, Y, w, h) {
    if (!SDV.tiles) return false;
    const t = SDV.tiles.get(id);
    if (!t) return false;
    let img = imgCache[id];
    if (!img) {
      img = new Image();
      img.src = t.dataUrl;
      imgCache[id] = img;
      img.onload = () => { if (currentPanel && currentCtx) drawCanvas(currentPanel, currentCtx); };
    }
    if (img.complete && img.naturalWidth) {
      ctx2d.imageSmoothingEnabled = false;
      ctx2d.drawImage(img, X, Y, w, h);
      return true;
    }
    return false; // 尚未加载完，调用方走兜底
  }

  // ---------- 真实 tilesheet 渲染（xnb.js 解析出来的原版游戏贴图）----------
  // 优先用 SDV.tilesheets + SDV.tileCoords 抠图；若 tilesheet 未加载则返回 false 让上层走 AI 兜底

  // 取当前 save 所在季节（决定用哪张 *_outdoors.xnb / *_trees.xnb）
  function getCurrentSeason(c) {
    try {
      const s = P.childText(c.doc.documentElement, 'currentSeason') || '';
      if (s) return s.toLowerCase();
    } catch (e) {}
    return null;
  }

  // 从 SDV.tilesheets 抠一个 tile
  // tile: { rel, sx, sy, sw, sh } | null
  // 成功返回 true
  function blitTile(ctx2d, tile, X, Y, w, h) {
    if (!tile) return false;
    if (!SDV.tilesheets || !SDV.tilesheets.has(tile.rel)) return false;
    const sheet = SDV.tilesheets.get(tile.rel);
    if (!sheet) return false;
    // 兼容 HTMLImageElement（complete 检查）与 ImageBitmap（无 complete）
    if (sheet instanceof ImageBitmap) {
      ctx2d.imageSmoothingEnabled = false;
      ctx2d.drawImage(sheet, tile.sx, tile.sy, tile.sw, tile.sh, X, Y, w, h);
      return true;
    }
    if (sheet.complete && sheet.naturalWidth) {
      ctx2d.imageSmoothingEnabled = false;
      ctx2d.drawImage(sheet, tile.sx, tile.sy, tile.sw, tile.sh, X, Y, w, h);
      return true;
    }
    return false;
  }

  // 抠一个地面 tile（草地/耕地/水/路径/沙/悬崖/石/树桩/蘑菇/杂草/草丛）
  function drawRealTile(ctx2d, opts, X, Y, w, h, c) {
    if (!SDV.tileCoords) return false;
    const o = Object.assign({}, opts);
    if (!o.season) o.season = getCurrentSeason(c);
    const tile = SDV.tileCoords.ground(o);
    if (!tile) return false;
    return blitTile(ctx2d, tile, X, Y, w, h);
  }

  // 抠一栋建筑
  function drawRealBuilding(ctx2d, type, X, Y, w, h) {
    if (!SDV.tileCoords) return false;
    const tile = SDV.tileCoords.building(type);
    if (!tile) return false;
    return blitTile(ctx2d, tile, X, Y, w, h);
  }

  // 抠一株作物（按 seedIndex + 生长阶段）
  function drawRealCrop(ctx2d, rowInSpriteSheet, stage, X, Y, w, h) {
    if (!SDV.tileCoords) return false;
    const tile = SDV.tileCoords.crop({ rowInSpriteSheet, stage });
    if (!tile) return false;
    return blitTile(ctx2d, tile, X, Y, w, h);
  }

  // 抠一棵树（按 treeType + 阶段 + 季节）
  function drawRealTree(ctx2d, treeType, stage, X, Y, w, h, c) {
    if (!SDV.tileCoords) return false;
    const season = getCurrentSeason(c || currentCtx);
    const tile = SDV.tileCoords.tree({ treeType, growthStage: stage, season });
    if (!tile) return false;
    return blitTile(ctx2d, tile, X, Y, w, h);
  }

  // 抠一棵果树（treeId → fruitTrees.png 行号，生长阶段选列）
  function drawRealFruitTree(ctx2d, treeId, stage, X, Y, w, h) {
    if (!SDV.fruitTreesData) return false;
    const d = SDV.fruitTreesData[String(treeId)];
    if (!d) return false;
    const sheet = SDV.tilesheets && SDV.tilesheets.get(d.tex);
    if (!sheet || !sheet.complete || !sheet.naturalWidth) return false;
    const sx = Math.max(0, Math.min(4, stage || 0)) * 48;
    const sy = d.row * 80;
    ctx2d.imageSmoothingEnabled = false;
    ctx2d.drawImage(sheet, sx, sy, 48, 80, X, Y, w, h);
    return true;
  }

  // 抠一段栅栏
  function drawRealFence(ctx2d, type, neighborMask, X, Y, w, h) {
    if (!SDV.tileCoords) return false;
    const tile = SDV.tileCoords.fence({ type, neighborMask });
    if (!tile) return false;
    return blitTile(ctx2d, tile, X, Y, w, h);
  }

  // 模块内捕获的 api/ctx/engine，供子函数（批量/检视快捷操作）使用
  let currentApi = null, currentCtx = null, currentEngine = null;
  let gridCache = null;

  function render(api, panel) {
    currentApi = api; currentCtx = api.ctx; currentEngine = api.engine;
    const c = api.ctx;
    const farm = P.resolve(c, FARM);
    if (!farm) { panel.innerHTML = '<div class="card"><div class="empty">未找到 Farm 地点</div></div>'; return; }
    const objN = (P.resolve(c, farmPath('objects')) || { children: [] }).children.length;
    const tfN = (P.resolve(c, farmPath('terrainFeatures')) || { children: [] }).children.length;
    const bldN = (P.resolve(c, farmPath('buildings')) || { children: [] }).children.length;

    panel.innerHTML = `
      <div class="card">
        <h3>农场地图规划器（M4）</h3>
        <p class="hint">${W}×${H} 格 · 物品 ${objN} · 地形 ${tfN} · 建筑 ${bldN}。滚轮缩放、拖拽平移（查看工具下）；点击/拖拽格子编辑。覆盖=洒水器/稻草人浇水范围。</p>
        <p class="hint" style="background:#1a2a1a;padding:6px 10px;border-radius:6px;margin:6px 0">
          💡 <b>想要 100% 游戏原版画质？</b>点上方工具栏的 <code>🎨 加载游戏贴图</code>，选中你本机 <code>&lt;Stardew Valley&gt;/Content/</code> 目录（需用 Chrome / Edge；首次会解 50+ 张 XNB tilesheet 缓存到 IndexedDB，之后秒开）。不加载会继续用 AI 风格精灵 + 程序化色块兜底。
        </p>
        <div class="row tight" id="layer-bar">
          ${layerChk('terr', '地形')}${layerChk('crops', '作物')}${layerChk('obj', '物品')}${layerChk('bld', '建筑')}${layerChk('grid', '网格')}${layerChk('coverage', '覆盖')}${layerChk('labels', '标签')}
        </div>
        <div class="row tight" id="toolbar-farm">
          ${toolBtn('view', '查看/平移')}${toolBtn('place', '放置物品')}${toolBtn('rmobj', '移除物品')}${toolBtn('paint', '绘制地形')}
        </div>
        <div class="row tight" id="tool-opts">
          <span id="place-opt" style="${M.tool === 'place' ? '' : 'display:none'}">
            物品 <input id="f-item" class="mini-num" value="${esc(M.itemId)}" style="width:92px" placeholder="ID 如 645">
            <button class="mini" id="f-palette-btn">物品面板…</button>
          </span>
          <span id="paint-opt" style="${M.tool === 'paint' ? '' : 'display:none'}">
            类型 <select id="f-terr">
              <option value="Grass" ${M.terr === 'Grass' ? 'selected' : ''}>草</option>
              <option value="HoeDirt" ${M.terr === 'HoeDirt' ? 'selected' : ''}>耕地</option>
              <option value="Flooring" ${M.terr === 'Flooring' ? 'selected' : ''}>地板</option>
              <option value="__remove" ${M.terr === '__remove' ? 'selected' : ''}>删除地形</option>
            </select>
          </span>
        </div>
        <div class="row tight" id="zoom-bar">
          <label>缩放</label>
          <input type="range" id="f-zoom" min="0.3" max="4" step="0.1" value="${M.view.scale}">
          <span id="f-zoom-val" class="meta">${Math.round(M.view.scale * 100)}%</span>
          <button class="mini" id="f-fit">适应窗口</button>
          <button class="mini" id="f-export">导出 PNG</button>
          <button class="mini" id="f-ripen">全部作物成熟</button>
          <button class="mini" id="f-water">全部耕地浇水</button>
        </div>
        <div class="row tight" id="reference-bar">
          <label class="mini">对照图 <input id="f-reference" type="file" accept="image/png,image/webp,image/jpeg" hidden><button class="mini" id="f-reference-btn" type="button">选择截图…</button></label>
          <label>叠加 <input id="f-reference-alpha" type="range" min="0" max="1" step="0.05" value="${M.reference.alpha}"></label>
          <span id="f-reference-status" class="meta">未加载（完整农场截图应为 ${W * TILE}×${H * TILE}）</span>
        </div>
      </div>
      <div class="card" id="farm-workspace">
        <div id="palette" class="farm-palette" style="display:${M.tool === 'place' ? '' : 'none'}">
          <input id="palette-search" placeholder="搜索物品（中/英/ID）…">
          <div id="palette-list" class="farm-palette-list"></div>
        </div>
        <div class="farm-canvas-wrap">
          <div id="farm-coord" class="farm-coord">—</div>
          <div id="farm-scroll" class="farm-scroll">
            <canvas id="farm-canvas" style="image-rendering:pixelated;display:block"></canvas>
          </div>
          <div id="farm-tip" class="farm-tip"></div>
        </div>
        <div id="farm-inspect" class="farm-inspect"></div>
      </div>
      <div class="card"><h4>建筑列表（${bldN}）</h4><div id="bld-list"></div><h4 style="margin-top:14px">农场实体汇总</h4><div id="farm-entity-list"></div></div>`;

    buildPalette(panel);
    bind(api, panel, c);
    resizeCanvas(panel);
    drawCanvas(panel, c);
    renderInspect(panel, c);
    renderBuildings(panel, c);
    renderFarmEntities(panel, c);
  }

  function layerChk(name, label) {
    return `<label class="chk"><input type="checkbox" data-layer="${name}" ${M.layers[name] ? 'checked' : ''}>${label}</label>`;
  }
  function toolBtn(name, label) {
    return `<button class="mini ${M.tool === name ? 'on' : ''}" data-tool="${name}">${label}</button>`;
  }

  // ---------- 数据读取 ----------
  function forVecDict(dictEl, cb) {
    if (!dictEl) return;
    const ch = dictEl.children;
    for (let i = 0; i < ch.length; i++) {
      const item = ch[i];
      if (item.tagName !== 'item') continue;
      const keyEl = P.child(item, 'key'); if (!keyEl) continue;
      const v2 = P.child(keyEl, 'Vector2'); if (!v2) continue;
      const x = U.num(P.childText(v2, 'X')), y = U.num(P.childText(v2, 'Y'));
      cb(x, y, P.child(item, 'value'), item);
    }
  }
  function findVecItem(dictEl, x, y) {
    let found = null;
    forVecDict(dictEl, (cx, cy, _v, item) => { if (cx === x && cy === y) found = item; });
    return found;
  }
  function readIntArray(el) {
    if (!el) return [];
    const out = [];
    for (const n of el.children) if (n.tagName === 'int') out.push(U.num(n.textContent, 0));
    return out;
  }
  function buildGrid(c) {
    const grid = new Map();
    const get = (x, y) => { const k = x + ',' + y; let g = grid.get(k); if (!g) { g = {}; grid.set(k, g); } return g; };
    const objs = P.resolve(c, farmPath('objects'));
    forVecDict(objs, (x, y, v) => {
      const o = P.child(v, 'Object'); if (!o) return;
      const itemId = P.childText(o, 'itemId') || P.childText(o, 'parentSheetIndex') || '0';
      get(x, y).obj = {
        itemId,
        name: P.childText(o, 'name') || itemId,
        quality: P.childText(o, 'quality') || '0',
        psi: P.childText(o, 'parentSheetIndex') || '0',
        bigCraftable: P.childText(o, 'bigCraftable') === 'true',
      };
    });
    const tfs = P.resolve(c, farmPath('terrainFeatures'));
    forVecDict(tfs, (x, y, v) => {
      const tf = v.children[0]; if (!tf) return;
      const type = tf.getAttribute('xsi:type') || tf.tagName;
      const cell = get(x, y);
      cell.terr = type;
      if (type === 'HoeDirt') {
        const crop = P.child(tf, 'crop');
        if (crop) {
          const phases = readIntArray(P.child(crop, 'phaseDays'));
          const cur = U.num(P.childText(crop, 'currentPhase'), 0);
          const mature = crop.getAttribute('fullyGrown') === 'true' || (phases.length && cur >= phases.length - 1);
          const seedIndex = P.childText(crop, 'seedIndex') || P.childText(crop, 'netSeedIndex') || '';
          cell.crop = { dead: P.childText(crop, 'dead') === 'true', phase: cur, phases: phases.length, mature, seedIndex, rowInSpriteSheet: P.childText(crop, 'rowInSpriteSheet') || '', spriteId: CROP_SEED_TO_SPRITE[String(seedIndex)] || null };
        }
        // 读取耕地状态：0=dry, 1=watered, 2=fertilized
        cell.dirt = { state: U.num(P.childText(tf, 'state'), 0) };
      } else if (type === 'Flooring') {
        cell.flooring = P.childText(tf, 'whichFloor') || 'wood';
      } else if (type === 'Tree' || type === 'FruitTree') {
        const fruit = type === 'FruitTree';
        const treeType = fruit ? P.childText(tf, 'treeId') : P.childText(tf, 'treeType');
        cell.tree = { stage: U.num(P.childText(tf, 'growthStage'), 0), fruit, treeType: String(treeType || (fruit ? '628' : '1')) };
      }
    });
    const blds = P.resolve(c, farmPath('buildings'));
    if (blds) {
      const ch = blds.children;
      for (let i = 0; i < ch.length; i++) {
        const b = ch[i];
        const tx = U.num(P.childText(b, 'tileX')), ty = U.num(P.childText(b, 'tileY'));
        const tw = U.num(P.childText(b, 'tilesWide'), 1), th = U.num(P.childText(b, 'tilesHigh'), 1);
        for (let dx = 0; dx < tw; dx++) for (let dy = 0; dy < th; dy++) get(tx + dx, ty + dy).bld = { type: P.childText(b, 'buildingType'), idx: i };
      }
    }
    return grid;
  }

  // ---------- 原生 xTile 地图（Farm.xnb → TBin） ----------
  function farmMap(c) {
    const which = U.num(P.childText(c.doc.documentElement, 'whichFarm'), 0);
    return SDV.getFarmMap ? SDV.getFarmMap(which) : null;
  }
  function mapSheetRel(sheet, c) {
    if (!sheet) return null;
    let base = String(sheet.imageSource || '').replace(/\\/g, '/').replace(/^.*\//, '').replace(/\.xnb$/i, '');
    const season = getCurrentSeason(c) || 'spring';
    if (base === 'spring_outdoorsTileSheet') base = season + '_outdoorsTileSheet';
    else if (base === 'spring_outdoorTileSheet_extra') base = season + '_outdoorTileSheet_extra';
    return 'Maps/' + base + '.xnb';
  }
  function drawMapLayer(ctx2d, map, layerNames, tp, c) {
    if (!map || !SDV.tilesheets) return false;
    const names = new Set(layerNames);
    let drawn = false;
    for (const layer of map.layers) {
      if (!layer.visible || !names.has(layer.id)) continue;
      for (let y = 0; y < layer.size.h; y++) for (let x = 0; x < layer.size.w; x++) {
        const t = layer.tiles[y][x]; if (!t || !t.sheet) continue;
        const image = SDV.tilesheets.get(mapSheetRel(t.sheet, c));
        // 当前加载器通常返回 HTMLImageElement；这里也接受 ImageBitmap/Canvas，避免
        // 因没有 HTMLImageElement.complete 属性而把整张原生 Farm 地图跳过。
        const iw = image && (image.naturalWidth || image.videoWidth || image.width);
        const ih = image && (image.naturalHeight || image.videoHeight || image.height);
        const ready = image && (image.complete === undefined || image.complete);
        if (!ready || !iw || !ih) continue;
        const frame = t.animated && t.frames && t.frames[0] ? t.frames[0] : t;
        const sw = t.sheet.tileSize.w || 16, sh = t.sheet.tileSize.h || 16;
        const col = frame.index % t.sheet.sheetSize.w, row = Math.floor(frame.index / t.sheet.sheetSize.w);
        const sx = (t.sheet.margin.w || 0) + col * (sw + (t.sheet.spacing.w || 0));
        const sy = (t.sheet.margin.h || 0) + row * (sh + (t.sheet.spacing.h || 0));
        ctx2d.imageSmoothingEnabled = false;
        ctx2d.drawImage(image, sx, sy, sw, sh, x * tp, y * tp, tp, tp);
        drawn = true;
      }
    }
    return drawn;
  }
  function mapPropertiesAt(map, x, y) {
    if (!map) return {};
    const out = {};
    for (const layer of map.layers) {
      const t = layer.tiles[y] && layer.tiles[y][x]; if (!t) continue;
      Object.assign(out, t.sheet && t.sheet.properties ? tileSheetProperties(t.sheet.properties, t.index) : {}, t.properties || {});
    }
    return out;
  }
  function tileSheetProperties(props, index) {
    const prefix = '@TileIndex@' + index + '@', out = {};
    for (const key of Object.keys(props || {})) if (key.indexOf(prefix) === 0) out[key.slice(prefix.length)] = props[key];
    return out;
  }

  // ---------- Canvas 绘制 ----------
  function resizeCanvas(panel) {
    const cv = panel.querySelector('#farm-canvas'); if (!cv) return;
    const tp = TILE * M.view.scale;
    cv.width = Math.round(W * tp); cv.height = Math.round(H * tp);
  }
  function getCtx(cv) {
    try { return cv.getContext && cv.getContext('2d'); } catch (e) { return null; }
  }
  function drawCanvas(panel, c) {
    const cv = panel.querySelector('#farm-canvas'); if (!cv) return;
    const ctx2d = getCtx(cv);
    gridCache = buildGrid(c); // 始终构建（供检视/悬停复用），即使无画布
    currentPanel = panel;
    if (!ctx2d) return; // jsdom 等无 canvas 环境：跳过绘制（不报错）
    const s = M.view.scale, tp = TILE * s;
    ctx2d.clearRect(0, 0, cv.width, cv.height);
    // 即使原版地图贴图尚未完成加载，也绝不让透明画布显示为黑色。
    // 标准农场的可编辑地面以夏季黄土作为可辨识的安全底图。
    ctx2d.fillStyle = '#e6ad36'; ctx2d.fillRect(0, 0, cv.width, cv.height);
    const baseMap = farmMap(c);
    // 静态地图在动态 XML 数据之前：完整 80×65 底图、水域、山体、固定装饰。
    // 优先用烘焙好的原生整图（像素级还原）；烘焙图不可用（file:// 限制或资源缺失）时回退运行时 tBIN 重拼。
    const bakedBg = layoutImage('bg', c);
    let hasBaseMap = false;
    if (bakedBg) {
      ctx2d.imageSmoothingEnabled = false;
      ctx2d.drawImage(bakedBg, 0, 0, W * tp, H * tp);
      hasBaseMap = true;
    } else {
      hasBaseMap = drawMapLayer(ctx2d, baseMap, ['Back', 'Buildings', 'Paths'], tp, c);
    }

    // 1) 底色：草地（base）+ 地形覆盖
    if (M.layers.base || M.layers.terr) {
      for (const [k, cell] of gridCache) {
        const [x, y] = k.split(',').map(Number);
        const X = x * tp, Y = y * tp;
        if (M.layers.base && !cell.bld && !hasBaseMap) {
          // 优先：真实 tilesheet 草底（按季节）
          if (drawRealTile(ctx2d, { kind: 'grass' }, X, Y, tp, tp, c)) continue;
          // 兜底：AI 精灵 → 纯色
          if (!drawSprite(ctx2d, 'terr_grass', X, Y, tp, tp)) { ctx2d.fillStyle = TERR.Grass; ctx2d.fillRect(X, Y, tp, tp); }
        }
        if (M.layers.terr && cell.terr) {
          if (cell.terr === 'HoeDirt') {
            // 优先：真实 tilesheet（按 watered/fertilized 状态切）
            const state = (cell.dirt && cell.dirt.state === 1) ? 'wet'
                         : (cell.dirt && cell.dirt.state === 2) ? 'fert' : 'dry';
            if (drawRealTile(ctx2d, { kind: 'hoedirt', state }, X, Y, tp, tp, c)) continue;
            if (!drawSprite(ctx2d, 'terr_dirt', X, Y, tp, tp)) { ctx2d.fillStyle = TERR.HoeDirt; ctx2d.fillRect(X, Y, tp, tp); }
          }
          else if (cell.terr === 'Water') {
            if (drawRealTile(ctx2d, { kind: 'water' }, X, Y, tp, tp, c)) continue;
            if (!drawSprite(ctx2d, 'terr_water', X, Y, tp, tp)) { ctx2d.fillStyle = TERR.Water; ctx2d.fillRect(X, Y, tp, tp); }
          }
          else if (cell.terr === 'Flooring') {
            if (drawFlooring(ctx2d, cell.flooring, X, Y, tp)) continue;
            ctx2d.fillStyle = TERR.Flooring; ctx2d.fillRect(X, Y, tp, tp);
          }
          else { ctx2d.fillStyle = TERR[cell.terr] || TERR.default; ctx2d.fillRect(X, Y, tp, tp); }
        }
      }
    }
    // 2) 树（地形层内）
    if (M.layers.terr) {
      drawLargeTerrainFeatures(ctx2d, c, tp);
      drawResourceClumps(ctx2d, c, tp);
      for (const [k, cell] of gridCache) {
        if (!cell.tree) continue;
        const [x, y] = k.split(',').map(Number);
        drawTree(ctx2d, cell.tree, x, y, tp);
      }
    }
    // 3) 作物
    if (M.layers.crops) {
      for (const [k, cell] of gridCache) {
        if (!cell.crop) continue;
        const [x, y] = k.split(',').map(Number);
        drawCrop(ctx2d, cell.crop, x, y, tp);
      }
    }
    // 4) 物品/对象
    if (M.layers.obj) {
      for (const [k, cell] of gridCache) {
        if (!cell.obj) continue;
        const [x, y] = k.split(',').map(Number);
        drawObject(ctx2d, panel, cell.obj, x, y, tp);
      }
    }
    // 5) 覆盖
    if (M.layers.coverage) drawCoverage(ctx2d, tp);
    // 6) 建筑（拉伸到整栋区域）
    if (M.layers.bld) {
      const blds = P.resolve(c, farmPath('buildings'));
      if (blds) {
        const ch = blds.children;
        for (let i = 0; i < ch.length; i++) {
          const b = ch[i];
          const tx = U.num(P.childText(b, 'tileX')), ty = U.num(P.childText(b, 'tileY'));
          const tw = U.num(P.childText(b, 'tilesWide'), 1), th = U.num(P.childText(b, 'tilesHigh'), 1);
          const type = P.childText(b, 'buildingType');
          let X = tx * tp, Y = ty * tp, Wp = tw * tp, Hp = th * tp;
          // XML 记录的是占地/碰撞框；原版建筑贴图通常更高，必须向上溢出而非压缩。
          const visual = SDV.tileCoords && SDV.tileCoords.building(type);
          let realW = 0, realH = 0;
          if (visual && visual.sw && visual.sh) {
            realW = (visual.sw / 16) * tp; realH = (visual.sh / 16) * tp;
          }
          // 优先：真实 tilesheet 建筑 sprite
          const offX = visual && visual.dx ? visual.dx * (tp / 64) : 0;
          const offY = visual && visual.dy ? visual.dy * (tp / 64) : 0;
          if (realW && realH && drawRealBuilding(ctx2d, type, X + offX, Y + offY - Math.max(0, realH - th * tp), realW, realH)) {
            // 已用真实贴图
          } else {
            // AI 兜底：按占地框尺寸绘制，避免把 32×32 精灵拉伸到原版大图尺寸。
            const sid = BUILDING_SPRITE[type] || ('bld_' + type.toLowerCase());
            if (!drawSprite(ctx2d, sid, X, Y, Wp, Hp)) {
              ctx2d.fillStyle = BUILDING_COLOR[type] || BUILDING_COLOR.default;
              ctx2d.globalAlpha = 0.6; ctx2d.fillRect(X, Y, Wp, Hp); ctx2d.globalAlpha = 1;
              ctx2d.strokeStyle = '#0c0c0c'; ctx2d.lineWidth = Math.max(1, s);
              ctx2d.strokeRect(X + 0.5, Y + 0.5, Wp - 1, Hp - 1);
            }
          }
          if (M.layers.labels && tp >= 9) {
            ctx2d.font = `bold ${Math.min(11, tp * 0.42)}px sans-serif`; ctx2d.textAlign = 'center';
            ctx2d.lineWidth = 3; ctx2d.strokeStyle = 'rgba(0,0,0,0.7)';
            ctx2d.strokeText(type, X + Wp / 2, Y + Hp / 2 + 3);
            ctx2d.fillStyle = '#fff'; ctx2d.fillText(type, X + Wp / 2, Y + Hp / 2 + 3);
          }
        }
      }
    }
    // 原生前景遮挡层最后绘制，和游戏的树冠/崖壁遮挡顺序一致。
    const bakedFg = layoutImage('fg', c);
    if (bakedFg) {
      ctx2d.imageSmoothingEnabled = false;
      ctx2d.drawImage(bakedFg, 0, 0, W * tp, H * tp);
    } else {
      drawMapLayer(ctx2d, baseMap, ['Front', 'AlwaysFront', 'AlwaysFront2'], tp, c);
    }
    // 7) 参考截图叠加与差异统计。完整农场截图和此 canvas 同为 80×65×16px 时可逐 Tile 对齐。
    drawReference(ctx2d, cv, tp);
    // 8) 网格
    if (M.layers.grid) {
      ctx2d.strokeStyle = 'rgba(255,255,255,0.10)'; ctx2d.lineWidth = 1;
      for (let x = 0; x <= W; x++) { ctx2d.beginPath(); ctx2d.moveTo(x * tp, 0); ctx2d.lineTo(x * tp, H * tp); ctx2d.stroke(); }
      for (let y = 0; y <= H; y++) { ctx2d.beginPath(); ctx2d.moveTo(0, y * tp); ctx2d.lineTo(W * tp, y * tp); ctx2d.stroke(); }
    }
    // 9) 选中
    if (M.selTile) {
      ctx2d.strokeStyle = '#ffd166'; ctx2d.lineWidth = Math.max(2, s * 1.5);
      ctx2d.strokeRect(M.selTile.x * tp + 1, M.selTile.y * tp + 1, tp - 2, tp - 2);
      ctx2d.lineWidth = 1;
    }
  }
  function drawFlooring(ctx2d, floorId, X, Y, tp) {
    const sheet = SDV.tilesheets && SDV.tilesheets.get('TileSheets/Floors.xnb');
    if (!sheet || !sheet.complete || !sheet.naturalWidth) return false;
    // Flooring.whichFloor 是 Floors 图集中的样式编号。每种样式有 2×2 个拼接角，
    // 单个地板条目本身仍保留其起始 tile；相邻条目的拼接会在后续自动铺地时补齐。
    const index = Math.max(0, Number(floorId) || 0), cols = Math.max(1, Math.floor(sheet.naturalWidth / 16));
    ctx2d.imageSmoothingEnabled = false;
    ctx2d.drawImage(sheet, (index % cols) * 16, Math.floor(index / cols) * 16, 16, 16, X, Y, tp, tp);
    return true;
  }
  function drawReference(ctx2d, cv, tp) {
    const ref = M.reference.image;
    if (!ref || !ref.complete || !ref.naturalWidth) return;
    const w = W * tp, h = H * tp;
    // diff 必须在叠加参考图前读取当前重建结果。
    if (ref.naturalWidth === w && ref.naturalHeight === h && tp === TILE) {
      try {
        const actual = ctx2d.getImageData(0, 0, w, h).data;
        const probe = document.createElement('canvas'); probe.width = w; probe.height = h;
        const pc = probe.getContext('2d'); pc.imageSmoothingEnabled = false; pc.drawImage(ref, 0, 0);
        const expected = pc.getImageData(0, 0, w, h).data;
        let pixels = 0, tiles = 0;
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
          let changed = false;
          for (let py = 0; py < TILE; py++) for (let px = 0; px < TILE; px++) {
            const i = ((y * TILE + py) * w + x * TILE + px) * 4;
            if (actual[i] !== expected[i] || actual[i + 1] !== expected[i + 1] || actual[i + 2] !== expected[i + 2] || actual[i + 3] !== expected[i + 3]) { pixels++; changed = true; }
          }
          if (changed) tiles++;
        }
        M.reference.diff = { pixels, tiles };
      } catch (_) { M.reference.diff = null; }
    } else M.reference.diff = null;
    ctx2d.save(); ctx2d.globalAlpha = M.reference.alpha; ctx2d.imageSmoothingEnabled = false;
    ctx2d.drawImage(ref, 0, 0, w, h); ctx2d.restore();
  }
  function terrColor(cell) {
    if (cell.terr === 'HoeDirt') return TERR.HoeDirt;
    if (cell.terr === 'Grass') return TERR.Grass;
    if (cell.terr === 'Flooring') return TERR.Flooring;
    if (cell.terr === 'Water') return TERR.Water;
    return TERR[cell.terr] || TERR.default;
  }
  function drawCrop(ctx2d, crop, x, y, tp) {
    const X = x * tp, Y = y * tp;
    if (crop.dead) {
      const pad = tp * 0.2;
      ctx2d.fillStyle = '#7a5a3a'; ctx2d.fillRect(X + pad, Y + pad, tp - 2 * pad, tp - 2 * pad);
      ctx2d.strokeStyle = '#3a2a1a'; ctx2d.beginPath();
      ctx2d.moveTo(X + pad, Y + pad); ctx2d.lineTo(X + tp - pad, Y + tp - pad);
      ctx2d.moveTo(X + tp - pad, Y + pad); ctx2d.lineTo(X + pad, Y + tp - pad); ctx2d.stroke();
      return;
    }
    // 原版作物精灵是 16×32，底边贴所在格下沿、向上溢出 1 格。
    if (drawRealCrop(ctx2d, crop.rowInSpriteSheet, crop.phase, X, Y - tp, tp, tp * 2)) {
      if (crop.mature) { ctx2d.fillStyle = '#ffd166'; ctx2d.beginPath(); ctx2d.arc(X + tp / 2, Y + tp * 0.32, Math.max(2, tp * 0.16), 0, 7); ctx2d.fill(); }
      return;
    }
    if (crop.spriteId && drawSprite(ctx2d, crop.spriteId, X, Y, tp, tp)) {
      if (crop.mature) { ctx2d.fillStyle = '#ffd166'; ctx2d.beginPath(); ctx2d.arc(X + tp / 2, Y + tp * 0.32, Math.max(2, tp * 0.16), 0, 7); ctx2d.fill(); }
      return;
    }
    // 兜底：按生长阶段上色矩形
    const stage = crop.phases ? Math.min(crop.phase, crop.phases - 1) / Math.max(1, crop.phases - 1) : 0.5;
    const col = CROP_COLORS[Math.min(CROP_COLORS.length - 1, Math.floor(stage * CROP_COLORS.length))];
    ctx2d.fillStyle = col;
    const h = tp * (0.3 + 0.6 * stage);
    ctx2d.fillRect(X + tp * 0.35, Y + (tp - h), tp * 0.3, h);
    if (crop.mature) { ctx2d.fillStyle = '#ffd166'; ctx2d.beginPath(); ctx2d.arc(X + tp / 2, Y + tp * 0.35, Math.max(2, tp * 0.16), 0, 7); ctx2d.fill(); }
  }
  function drawTree(ctx2d, tree, x, y, tp) {
    // 果树走 fruitTrees.png（treeId → 行号）。
    if (tree.fruit && drawRealFruitTree(ctx2d, tree.treeType, tree.stage, (x - 1) * tp, (y - 4) * tp, tp * 3, tp * 5)) return;
    // 成熟树用原版 3×5（48×80）大图，底边贴树干格下沿、横向居中。
    if (tree.stage >= 5 && drawRealTree(ctx2d, tree.treeType, tree.stage, (x - 1) * tp, (y - 4) * tp, tp * 3, tp * 5)) return;
    const sid = TREE_TYPE_TO_SPRITE[tree.treeType] || 'tree_oak';
    // 成熟树的锚点是树干底部 Tile，树冠会向上、向左右占多个 Tile；绝不能压进一个格子。
    const footprint = tree.stage >= 5 ? { w: 3, h: 4 } : tree.stage >= 3 ? { w: 2, h: 2 } : { w: 1, h: 1 };
    const w = tp * footprint.w, h = tp * footprint.h;
    if (drawSprite(ctx2d, sid, x * tp - (w - tp) / 2, y * tp + tp - h, w, h)) return;
    // 兜底：树干 + 树冠
    const stage = Math.max(0, Math.min(4, tree.stage));
    const cx = x * tp + tp / 2;
    const base = y * tp + tp - 2;
    const th = tp * (0.3 + 0.14 * stage);
    ctx2d.fillStyle = '#6b4a2a'; ctx2d.fillRect(cx - tp * 0.08, base - th, tp * 0.16, th);
    const r = tp * (0.18 + 0.1 * stage);
    ctx2d.fillStyle = tree.fruit ? '#3f8f4a' : '#2f6a2a';
    ctx2d.beginPath(); ctx2d.arc(cx, base - th, r, 0, 7); ctx2d.fill();
  }
  function featurePosition(el) {
    const p = P.child(el, 'tilePosition') || P.child(el, 'tile') || P.child(el, 'position');
    return { x: U.num(P.childText(p, 'X')), y: U.num(P.childText(p, 'Y')) };
  }
  function drawLargeTerrainFeatures(ctx2d, c, tp) {
    const list = P.resolve(c, farmPath('largeTerrainFeatures')); if (!list) return;
    for (const el of list.children) {
      const type = el.getAttribute('xsi:type') || el.tagName;
      const pos = featurePosition(el), size = U.num(P.childText(el, 'size'), 0);
      if (/Bush/i.test(type)) {
        const w = (size >= 2 ? 3 : size === 1 ? 2 : 1) * tp, h = (size >= 2 ? 2 : 1) * tp;
        if (!drawSprite(ctx2d, 'tree_bush', pos.x * tp - (w - tp) / 2, pos.y * tp + tp - h, w, h)) {
          ctx2d.fillStyle = '#2f6a2a'; ctx2d.fillRect(pos.x * tp, pos.y * tp, w, h);
        }
      }
    }
  }
  function drawResourceClumps(ctx2d, c, tp) {
    const list = P.resolve(c, farmPath('resourceClumps')); if (!list) return;
    for (const el of list.children) {
      const pos = featurePosition(el);
      const w = Math.max(1, U.num(P.childText(el, 'width'), 2)), h = Math.max(1, U.num(P.childText(el, 'height'), 2));
      if (!drawSprite(ctx2d, 'deco_stump', pos.x * tp, pos.y * tp + tp - h * tp, w * tp, h * tp)) {
        ctx2d.fillStyle = '#6b4a2a'; ctx2d.fillRect(pos.x * tp, pos.y * tp, w * tp, h * tp);
      }
    }
  }
  function isFence(obj) { return /fence|栅栏/i.test(obj.name) || ['322', '323', '324', '325', '326'].includes(String(obj.itemId)); }
  function drawObject(ctx2d, panel, obj, x, y, tp) {
    const id = String(obj.itemId);
    if (isFence(obj)) {
      if (!drawSprite(ctx2d, 'obj_fence', x * tp, y * tp, tp, tp)) drawFence(ctx2d, x, y, tp);
      return;
    }
    const sid = OBJ_SPRITE[id] || null;
    if (sid && drawSprite(ctx2d, sid, x * tp, y * tp, tp, tp)) return;
    // 原版物品 sheet。普通物品和大工艺品使用不同图集；无法命中时才保留调试色块。
    const rel = obj.bigCraftable ? 'TileSheets/Craftables.xnb' : 'Maps/springobjects.xnb';
    const sheet = SDV.tilesheets && SDV.tilesheets.get(rel);
    if (sheet && sheet.complete && sheet.naturalWidth) {
      const idx = Number(obj.psi || id);
      const cols = Math.max(1, Math.floor(sheet.naturalWidth / 16));
      ctx2d.imageSmoothingEnabled = false;
      if (obj.bigCraftable) {
        // 大工艺品（熔炉/木桶/宝箱/避雷针等）是 16×32 双格精灵，底边贴住所在格下沿向上溢出。
        const sx = (idx % cols) * 16, sy = Math.floor(idx / cols) * 32;
        ctx2d.drawImage(sheet, sx, sy, 16, 32, x * tp, (y - 1) * tp, tp, tp * 2);
      } else {
        const sx = (idx % cols) * 16, sy = Math.floor(idx / cols) * 16;
        ctx2d.drawImage(sheet, sx, sy, 16, 16, x * tp, y * tp, tp, tp);
      }
      return;
    }
    // 兜底：按物品色块 + 品质条（无 sprite 的物品仍可见）
    ctx2d.fillStyle = objColor(obj.psi || id);
    const pad = tp * 0.18;
    ctx2d.fillRect(x * tp + pad, y * tp + pad, tp - 2 * pad, tp - 2 * pad);
    if (obj.quality === '4') { ctx2d.fillStyle = '#c77dff'; ctx2d.fillRect(x * tp + 2, y * tp + 2, tp - 4, 2); }
    else if (obj.quality === '2') { ctx2d.fillStyle = '#5fae6a'; ctx2d.fillRect(x * tp + 2, y * tp + 2, tp - 4, 2); }
  }
  function drawFence(ctx2d, x, y, tp) {
    const c = '#9a7b4a';
    ctx2d.strokeStyle = c; ctx2d.lineWidth = Math.max(2, tp * 0.16);
    const cx = x * tp + tp / 2, cy = y * tp + tp / 2;
    const nb = (nx, ny) => { const g = gridCache.get(nx + ',' + ny); return g && g.obj && isFence(g.obj); };
    const segs = [[0, -1, 0, 0], [0, 1, 0, tp], [-1, 0, 0, 0], [1, 0, tp, 0]];
    ctx2d.beginPath();
    for (const [dx, dy, ox, oy] of segs) {
      if (nb(x + dx, y + dy)) { ctx2d.moveTo(cx, cy); ctx2d.lineTo(x * tp + ox, y * tp + oy); }
    }
    ctx2d.stroke();
  }
  function drawCoverage(ctx2d, tp) {
    const marks = [];
    for (const [k, cell] of gridCache) {
      if (!cell.obj) continue;
      const id = String(cell.obj.itemId);
      const [x, y] = k.split(',').map(Number);
      if (SPRINKLERS[id] != null) {
        const r = SPRINKLERS[id];
        for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) marks.push([x + dx, y + dy, 's']);
      } else if (SCARECROW_IDS.has(id)) {
        for (let dx = -8; dx <= 8; dx++) for (let dy = -8; dy <= 8; dy++) if (dx * dx + dy * dy <= 64) marks.push([x + dx, y + dy, 'c']);
      }
    }
    for (const [x, y, t] of marks) {
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      ctx2d.fillStyle = t === 's' ? 'rgba(90,200,120,0.16)' : 'rgba(230,200,90,0.14)';
      ctx2d.fillRect(x * tp, y * tp, tp, tp);
    }
  }

  // ---------- 检视面板 ----------
  function renderInspect(panel, c) {
    const el = panel.querySelector('#farm-inspect'); if (!el) return;
    if (!M.selTile) { el.innerHTML = '<div class="empty">点击地图上的格子查看/编辑内容</div>'; return; }
    const { x, y } = M.selTile;
    const grid = gridCache || buildGrid(c);
    const cell = grid.get(x + ',' + y) || {};
    const mapProps = mapPropertiesAt(farmMap(c), x, y);
    const rows = [];
    rows.push(`<div class="meta">坐标 (${x}, ${y})</div>`);
    rows.push(`<div class="meta">地形：${cell.terr || '—'}${cell.tree ? '（树 阶段' + cell.tree.stage + '）' : ''}</div>`);
    if (cell.crop) rows.push(`<div class="meta">作物：${cell.crop.dead ? '已枯死' : (cell.crop.mature ? '可收获 ✅' : '生长 ' + cell.crop.phase + '/' + cell.crop.phases)}</div>`);
    rows.push(`<div class="meta">物品：${cell.obj ? esc(cell.obj.name) + ' #' + esc(cell.obj.itemId) + (cell.obj.quality !== '0' ? ' 品质' + cell.obj.quality : '') : '—'}</div>`);
    rows.push(`<div class="meta">建筑：${cell.bld ? esc(cell.bld.type) : '—'}</div>`);
    const propText = Object.keys(mapProps).filter((k) => /Water|Passable|Buildable|Diggable|NoSpawn|NoFurniture|Type/i.test(k)).map((k) => k + '=' + mapProps[k]).join(' · ');
    rows.push(`<div class="meta">原生地图：${propText ? esc(propText) : '无特殊属性'}</div>`);
    let acts = '';
    if (cell.crop && !cell.crop.dead) acts += `<button class="mini" data-act="ripen">令此格成熟</button>`;
    if (cell.terr === 'HoeDirt') acts += `<button class="mini" data-act="water">令此格浇水</button>`;
    if (cell.obj) acts += `<button class="mini danger" data-act="rmobj">移除物品</button>`;
    if (cell.terr && cell.terr !== 'HoeDirt' && !cell.bld) acts += `<button class="mini danger" data-act="rmterr">删除地形</button>`;
    el.innerHTML = `<h4>格子 (${x}, ${y})</h4>` + rows.join('') + (acts ? `<div class="row tight" style="margin-top:10px">${acts}</div>` : '') + `<div class="hint">当前工具：${TOOL_ZH[M.tool]}</div>`;
    el.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => {
      const a = b.dataset.act;
      if (a === 'ripen') ripenTile(panel, c, x, y);
      else if (a === 'water') waterTile(panel, c, x, y);
      else if (a === 'rmobj') { removeObject(c, x, y); drawCanvas(panel, c); renderInspect(panel, c); }
      else if (a === 'rmterr') { removeTerrain(c, x, y); drawCanvas(panel, c); renderInspect(panel, c); }
    }));
  }

  function renderBuildings(panel, c) {
    const el = panel.querySelector('#bld-list'); if (!el) return;
    const blds = P.resolve(c, farmPath('buildings')); if (!blds) { el.innerHTML = '<div class="empty">无</div>'; return; }
    const rows = [];
    let i = 0;
    for (const b of blds.children) {
      rows.push(`<tr class="${i === M.selBuilding ? 'sel' : ''}" data-bld="${i}">
        <td>${esc(BUILDING_ZH[P.childText(b, 'buildingType')] || P.childText(b, 'buildingType'))}<span class="meta"><br>${esc(P.childText(b, 'buildingType'))}</span></td>
        <td><input class="mini-num" data-bx="${i}" value="${P.childText(b, 'tileX')}" style="width:60px"></td>
        <td><input class="mini-num" data-by="${i}" value="${P.childText(b, 'tileY')}" style="width:60px"></td>
      </tr>`);
      i++;
    }
    el.innerHTML = '<table class="tbl"><tr><th>类型</th><th>tileX</th><th>tileY</th></tr>' + rows.join('') + '</table>';
    el.querySelectorAll('[data-bld]').forEach((tr) => tr.addEventListener('click', (e) => {
      if (e.target.tagName === 'INPUT') return;
      M.selBuilding = +tr.dataset.bld; renderBuildings(panel, c);
    }));
    el.querySelectorAll('[data-bx]').forEach((inp) => inp.addEventListener('change', () => { if (currentApi) currentApi.set(farmPath(`buildings.[${inp.dataset.bx}].tileX`), inp.value); }));
    el.querySelectorAll('[data-by]').forEach((inp) => inp.addEventListener('change', () => { if (currentApi) currentApi.set(farmPath(`buildings.[${inp.dataset.by}].tileY`), inp.value); }));
  }
  function renderFarmEntities(panel, c) {
    const el = panel.querySelector('#farm-entity-list'); if (!el) return;
    const count = (name) => (P.resolve(c, farmPath(name)) || { children: [] }).children.length;
    const summarize = (dict, read) => {
      const types = {};
      forVecDict(dict, (_x, _y, v) => {
        const label = read(v);
        if (label) types[label] = (types[label] || 0) + 1;
      });
      return Object.entries(types).sort((a, b) => b[1] - a[1]).map(([name, n]) => `${esc(name)} ×${n}`).join(' · ') || '无';
    };
    const objects = P.resolve(c, farmPath('objects'));
    const objectSummary = summarize(objects, (v) => {
      const o = P.child(v, 'Object'); if (!o) return '';
      const id = P.childText(o, 'itemId') || P.childText(o, 'parentSheetIndex') || '';
      const known = SDV.itemIndex && (SDV.itemIndex.get(id) || SDV.itemIndex.get('(BC)' + id));
      return (known && (known.zh || known.en)) || P.childText(o, 'name') || id;
    });
    const tf = P.resolve(c, farmPath('terrainFeatures'));
    const types = {};
    forVecDict(tf, (_x, _y, v) => { const node = v && v.children[0]; const type = node && (node.getAttribute('xsi:type') || node.tagName); if (type) types[type] = (types[type] || 0) + 1; });
    const zh = { HoeDirt: '耕地/作物', Flooring: '地板/道路', Tree: '树木', FruitTree: '果树', Grass: '草', Bush: '灌木' };
    const terrain = Object.keys(types).map((k) => (zh[k] || k) + ' ' + types[k]).join(' · ') || '无';
    const summarizeList = (list, translate) => {
      const types = {};
      for (const node of (list && list.children) || []) {
        const raw = node.getAttribute('xsi:type') || node.tagName;
        const label = translate(raw); if (label) types[label] = (types[label] || 0) + 1;
      }
      return Object.entries(types).map(([name, n]) => `${esc(name)} ×${n}`).join(' · ') || '无';
    };
    const large = summarizeList(P.resolve(c, farmPath('largeTerrainFeatures')), (raw) => ({ Bush: '灌木丛', LargeTerrainFeature: '大型地形' })[raw] || raw);
    const clumps = summarizeList(P.resolve(c, farmPath('resourceClumps')), (raw) => ({ ResourceClump: '资源团块' })[raw] || raw);
    el.innerHTML = `<div class="meta">物品/机器（${count('objects')}）：${objectSummary}</div><div class="meta">地形：${esc(terrain)}</div><div class="meta">大型地形（${count('largeTerrainFeatures')}）：${large}；资源团块（${count('resourceClumps')}）：${clumps}</div>`;
  }

  // ---------- 绑定 ----------
  function bind(api, panel, c) {
    panel.querySelectorAll('#layer-bar [data-layer]').forEach((cb) => cb.addEventListener('change', () => { M.layers[cb.dataset.layer] = cb.checked; drawCanvas(panel, c); }));
    panel.querySelectorAll('#toolbar-farm [data-tool]').forEach((b) => b.addEventListener('click', () => {
      M.tool = b.dataset.tool;
      panel.querySelectorAll('#toolbar-farm [data-tool]').forEach((x) => x.classList.toggle('on', x.dataset.tool === M.tool));
      panel.querySelector('#place-opt').style.display = M.tool === 'place' ? '' : 'none';
      panel.querySelector('#paint-opt').style.display = M.tool === 'paint' ? '' : 'none';
      panel.querySelector('#palette').style.display = M.tool === 'place' ? '' : 'none';
      if (M.tool === 'place') buildPalette(panel);
    }));
    const itemInput = panel.querySelector('#f-item');
    if (itemInput) itemInput.addEventListener('change', () => { M.itemId = itemInput.value.trim(); });
    const terrSel = panel.querySelector('#f-terr');
    if (terrSel) terrSel.addEventListener('change', () => { M.terr = terrSel.value; });
    const palBtn = panel.querySelector('#f-palette-btn');
    if (palBtn) palBtn.addEventListener('click', () => { const pal = panel.querySelector('#palette'); pal.style.display = pal.style.display === 'none' ? '' : 'none'; if (pal.style.display !== 'none') buildPalette(panel); });

    const zoom = panel.querySelector('#f-zoom');
    if (zoom) zoom.addEventListener('input', () => {
      M.view.scale = +zoom.value;
      const zv = panel.querySelector('#f-zoom-val'); if (zv) zv.textContent = Math.round(M.view.scale * 100) + '%';
      resizeCanvas(panel); drawCanvas(panel, c);
    });
    const fit = panel.querySelector('#f-fit'); if (fit) fit.addEventListener('click', () => fitToWindow(panel));
    const exp = panel.querySelector('#f-export'); if (exp) exp.addEventListener('click', () => exportPng(panel));
    const ripen = panel.querySelector('#f-ripen'); if (ripen) ripen.addEventListener('click', () => batchRipen(panel, c));
    const water = panel.querySelector('#f-water'); if (water) water.addEventListener('click', () => batchWater(panel, c));
    const refInput = panel.querySelector('#f-reference');
    const refBtn = panel.querySelector('#f-reference-btn');
    if (refBtn && refInput) refBtn.addEventListener('click', () => refInput.click());
    if (refInput) refInput.addEventListener('change', () => {
      const file = refInput.files && refInput.files[0]; if (!file) return;
      const image = new Image(), url = URL.createObjectURL(file);
      image.onload = () => { URL.revokeObjectURL(url); M.reference.image = image; drawCanvas(panel, c); updateReferenceStatus(panel); };
      image.src = url;
    });
    const refAlpha = panel.querySelector('#f-reference-alpha');
    if (refAlpha) refAlpha.addEventListener('input', () => { M.reference.alpha = +refAlpha.value; drawCanvas(panel, c); updateReferenceStatus(panel); });

    const psearch = panel.querySelector('#palette-search');
    if (psearch) psearch.addEventListener('input', () => renderPaletteList(panel));

    // 画布交互
    const cv = panel.querySelector('#farm-canvas');
    const scroll = panel.querySelector('#farm-scroll');
    cv.addEventListener('mousemove', (e) => updateTip(panel, c, e));
    let down = false, panning = false, painting = false, lastTile = null, moved = false, start = null;
    cv.addEventListener('mousedown', (e) => {
      down = true; moved = false; start = { x: e.clientX, y: e.clientY };
      const t = tileFromEvent(panel, e); lastTile = t;
      if (M.tool === 'view') { panning = true; cv.style.cursor = 'grabbing'; }
      else { painting = true; applyToolAt(panel, c, t.x, t.y); }
    });
    const onMove = (e) => {
      if (!down) { updateTip(panel, c, e); return; }
      if (Math.abs(e.clientX - start.x) + Math.abs(e.clientY - start.y) > 4) moved = true;
      if (panning) { scroll.scrollLeft -= e.movementX; scroll.scrollTop -= e.movementY; return; }
      if (painting) { const t = tileFromEvent(panel, e); if (!lastTile || t.x !== lastTile.x || t.y !== lastTile.y) { lastTile = t; applyToolAt(panel, c, t.x, t.y); } }
    };
    const onUp = (e) => {
      if (!down) return;
      if (!moved && M.tool === 'view') { const t = tileFromEvent(panel, e); M.selTile = t; drawCanvas(panel, c); renderInspect(panel, c); }
      down = false; panning = false; painting = false; lastTile = null; cv.style.cursor = '';
      window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    scroll.addEventListener('wheel', (e) => {
      e.preventDefault();
      const old = M.view.scale;
      const f = e.deltaY < 0 ? 1.1 : 1 / 1.1;
      M.view.scale = Math.max(0.3, Math.min(4, old * f));
      if (zoom) zoom.value = M.view.scale;
      const zv = panel.querySelector('#f-zoom-val'); if (zv) zv.textContent = Math.round(M.view.scale * 100) + '%';
      const ratio = M.view.scale / old;
      resizeCanvas(panel); scroll.scrollLeft *= ratio; scroll.scrollTop *= ratio;
      drawCanvas(panel, c);
    }, { passive: false });
  }
  function updateReferenceStatus(panel) {
    const el = panel.querySelector('#f-reference-status'); if (!el) return;
    const ref = M.reference.image;
    if (!ref) { el.textContent = '未加载（完整农场截图应为 ' + (W * TILE) + '×' + (H * TILE) + '）'; return; }
    const d = M.reference.diff;
    el.textContent = ref.naturalWidth + '×' + ref.naturalHeight + (d ? ' · 差异 ' + d.tiles + '/' + (W * H) + ' Tile，' + d.pixels.toLocaleString() + ' 像素' : ' · 尺寸不匹配，无法逐像素比较');
  }

  function tileFromEvent(panel, e) {
    const cv = panel.querySelector('#farm-canvas');
    const r = cv.getBoundingClientRect();
    const x = Math.floor((e.clientX - r.left) / (TILE * M.view.scale));
    const y = Math.floor((e.clientY - r.top) / (TILE * M.view.scale));
    return { x, y };
  }
  function setTip(panel, coord, txt) {
    const co = panel.querySelector('#farm-coord'); if (co) co.textContent = coord;
    const tip = panel.querySelector('#farm-tip'); if (tip) tip.textContent = txt;
  }
  function updateTip(panel, c, e) {
    const t = tileFromEvent(panel, e);
    if (t.x < 0 || t.y < 0 || t.x >= W || t.y >= H) { setTip(panel, '—', ''); return; }
    const grid = gridCache || buildGrid(c);
    const cell = grid.get(t.x + ',' + t.y) || {};
    const parts = [];
    if (cell.terr) parts.push('地形:' + cell.terr);
    if (cell.crop) parts.push('作物' + (cell.crop.mature ? '(可收)' : '(生长' + cell.crop.phase + '/' + cell.crop.phases + ')'));
    if (cell.tree) parts.push('树(阶段' + cell.tree.stage + ')');
    if (cell.obj) parts.push('物品:' + cell.obj.name + (cell.obj.itemId ? '(#' + cell.obj.itemId + ')' : ''));
    if (cell.bld) parts.push('建筑:' + cell.bld.type);
    if (!parts.length) parts.push('空地');
    setTip(panel, '(' + t.x + ', ' + t.y + ')', parts.join(' · '));
  }

  function fitToWindow(panel) {
    const scroll = panel.querySelector('#farm-scroll');
    const availW = scroll.clientWidth - 4, availH = scroll.clientHeight - 4;
    if (!availW || !availH) return;
    const s = Math.min(availW / (W * TILE), availH / (H * TILE));
    M.view.scale = Math.max(0.3, Math.min(4, s));
    const zoom = panel.querySelector('#f-zoom'); if (zoom) zoom.value = M.view.scale;
    const zv = panel.querySelector('#f-zoom-val'); if (zv) zv.textContent = Math.round(M.view.scale * 100) + '%';
    resizeCanvas(panel); scroll.scrollLeft = 0; scroll.scrollTop = 0; drawCanvas(panel, currentCtx);
  }
  function exportPng(panel) {
    const cv = panel.querySelector('#farm-canvas'); if (!cv || !cv.toBlob) return;
    cv.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = 'farm.png'; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
  }

  // ---------- 工具应用 ----------
  function applyToolAt(panel, c, x, y) {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    if (M.tool === 'view') return;
    if (M.tool === 'place') placeObject(c, x, y, M.itemId);
    else if (M.tool === 'rmobj') removeObject(c, x, y);
    else if (M.tool === 'paint') { if (M.terr === '__remove') removeTerrain(c, x, y); else setTerrain(c, x, y, M.terr); }
    drawCanvas(panel, c); renderInspect(panel, c);
  }
  function placeObject(c, x, y, id) {
    const it = SDV.itemIndex && (SDV.itemIndex.get(String(id)) || SDV.itemIndex.get(id));
    const name = it ? (it.zh || it.en) : ('ID ' + id);
    const psi = /^\d+$/.test(String(id)) ? id : '0';
    const xml = `<Item xsi:type="Object"><isLostItem>false</isLostItem><category>0</category><hasBeenInInventory>false</hasBeenInInventory><name>${esc(name)}</name><parentSheetIndex>${esc(psi)}</parentSheetIndex><itemId>${esc(id)}</itemId><specialItem>false</specialItem><isRecipe>false</isRecipe><quality>0</quality><stack>1</stack><SpecialVariable>0</SpecialVariable></Item>`;
    const objs = P.resolve(c, farmPath('objects'));
    const existing = findVecItem(objs, x, y);
    let cmd;
    if (existing) cmd = new SDV.Command.ReplaceXML(existing, `<key><Vector2><X>${x}</X><Y>${y}</Y></Vector2></key><value>${xml}</value>`);
    else cmd = P.appendCommand(c, farmPath('objects'), 'item', `<key><Vector2><X>${x}</X><Y>${y}</Y></Vector2></key><value>${xml}</value>`);
    currentEngine.execute(cmd); softStatus(); currentApi.toast('已放置：' + name + ' @(' + x + ',' + y + ')');
  }
  function removeObject(c, x, y) {
    const objs = P.resolve(c, farmPath('objects')); if (!objs) return;
    const it = findVecItem(objs, x, y);
    if (it && it.parentNode) { currentEngine.execute(new SDV.Command.RemoveNode(objs, it)); softStatus(); currentApi.toast('已移除物品'); }
    else currentApi.toast('该格无物品');
  }
  function setTerrain(c, x, y, type) {
    const inner = type === 'Grass'
      ? '<TerrainFeature xsi:type="Grass"><grassType>1</grassType><numberOfWeeds>0</numberOfWeeds><grassSourceOffset>0</grassSourceOffset></TerrainFeature>'
      : type === 'HoeDirt'
        ? '<TerrainFeature xsi:type="HoeDirt"><wetness>0</wetness></TerrainFeature>'
        : '<TerrainFeature xsi:type="Flooring"><whichFloor>0</whichFloor></TerrainFeature>';
    const tfs = P.resolve(c, farmPath('terrainFeatures'));
    const existing = findVecItem(tfs, x, y);
    let cmd;
    if (existing) cmd = new SDV.Command.ReplaceXML(existing, `<key><Vector2><X>${x}</X><Y>${y}</Y></Vector2></key><value>${inner}</value>`);
    else cmd = P.appendCommand(c, farmPath('terrainFeatures'), 'item', `<key><Vector2><X>${x}</X><Y>${y}</Y></Vector2></key><value>${inner}</value>`);
    currentEngine.execute(cmd); softStatus(); currentApi.toast('已绘制地形：' + (type === 'Grass' ? '草' : type === 'HoeDirt' ? '耕地' : '地板'));
  }
  function removeTerrain(c, x, y) {
    const tfs = P.resolve(c, farmPath('terrainFeatures')); if (!tfs) return;
    const it = findVecItem(tfs, x, y);
    if (it && it.parentNode) { currentEngine.execute(new SDV.Command.RemoveNode(tfs, it)); softStatus(); currentApi.toast('已删除地形'); }
    else currentApi.toast('该格无地形');
  }

  // ---------- 批量 / 单格 作物操作（PatchEngine，可撤销）----------
  function hoeDirtAt(c, x, y) {
    const tfs = P.resolve(c, farmPath('terrainFeatures')); if (!tfs) return null;
    for (const item of tfs.children) {
      if (item.tagName !== 'item') continue;
      const keyEl = P.child(item, 'key'); const v2 = keyEl && P.child(keyEl, 'Vector2'); if (!v2) continue;
      if (U.num(P.childText(v2, 'X')) === x && U.num(P.childText(v2, 'Y')) === y) {
        const val = P.child(item, 'value'); if (!val) return null;
        const tfNode = P.child(val, 'TerrainFeature'); if (!tfNode) return null;
        if ((tfNode.getAttribute('xsi:type') || tfNode.tagName) === 'HoeDirt') return tfNode;
        return null;
      }
    }
    return null;
  }
  function ripenTile(panel, c, x, y) {
    const hd = hoeDirtAt(c, x, y); if (!hd) { currentApi.toast('该格无作物'); return; }
    const crop = P.child(hd, 'crop'); if (!crop) { currentApi.toast('该格无作物'); return; }
    const cmds = [];
    const cur = P.child(crop, 'currentPhase');
    const pd = P.child(crop, 'phaseDays');
    let maxPhase = 1; if (pd) { const a = readIntArray(pd); if (a.length) maxPhase = Math.max(0, a.length - 1); }
    if (cur) cmds.push(new SDV.Command.Text(cur, String(maxPhase)));
    const dop = P.child(crop, 'dayOfCurrentPhase'); if (dop) cmds.push(new SDV.Command.Text(dop, '0'));
    const fg = P.child(crop, 'fullyGrown'); if (fg) cmds.push(new SDV.Command.Text(fg, 'true'));
    if (!cmds.length) return;
    currentEngine.execute(new SDV.Command.Composite('成熟(' + x + ',' + y + ')', cmds));
    softStatus(); drawCanvas(panel, c); renderInspect(panel, c); currentApi.toast('已令此格作物成熟');
  }
  function waterTile(panel, c, x, y) {
    const hd = hoeDirtAt(c, x, y); if (!hd) { currentApi.toast('该格无耕地'); return; }
    const w = P.child(hd, 'wetness');
    if (w) currentEngine.execute(new SDV.Command.Text(w, '1'));
    else { const n = currentCtx.doc.createElement('wetness'); n.textContent = '1'; currentEngine.execute(new SDV.Command.InsertAfter(hd.lastChild, n)); }
    softStatus(); drawCanvas(panel, c); renderInspect(panel, c); currentApi.toast('已浇水');
  }
  function batchRipen(panel, c) {
    const tfs = P.resolve(c, farmPath('terrainFeatures')); if (!tfs) return;
    const cmds = []; let n = 0;
    for (const item of tfs.children) {
      if (item.tagName !== 'item') continue;
      const val = P.child(item, 'value'); if (!val) continue;
      const tfNode = P.child(val, 'TerrainFeature'); if (!tfNode) continue;
      if ((tfNode.getAttribute('xsi:type') || tfNode.tagName) !== 'HoeDirt') continue;
      const crop = P.child(tfNode, 'crop'); if (!crop) continue;
      const cur = P.child(crop, 'currentPhase');
      const pd = P.child(crop, 'phaseDays');
      let maxPhase = 1; if (pd) { const a = readIntArray(pd); if (a.length) maxPhase = Math.max(0, a.length - 1); }
      if (cur) cmds.push(new SDV.Command.Text(cur, String(maxPhase)));
      const dop = P.child(crop, 'dayOfCurrentPhase'); if (dop) cmds.push(new SDV.Command.Text(dop, '0'));
      const fg = P.child(crop, 'fullyGrown'); if (fg) cmds.push(new SDV.Command.Text(fg, 'true'));
      n++;
    }
    if (!n) { currentApi.toast('没有可成熟的作物'); return; }
    currentEngine.execute(new SDV.Command.Composite('全部作物成熟', cmds));
    softStatus(); drawCanvas(panel, c); renderInspect(panel, c); currentApi.toast('已令 ' + n + ' 株作物成熟');
  }
  function batchWater(panel, c) {
    const tfs = P.resolve(c, farmPath('terrainFeatures')); if (!tfs) return;
    const cmds = []; let n = 0;
    for (const item of tfs.children) {
      if (item.tagName !== 'item') continue;
      const val = P.child(item, 'value'); if (!val) continue;
      const tfNode = P.child(val, 'TerrainFeature'); if (!tfNode) continue;
      if ((tfNode.getAttribute('xsi:type') || tfNode.tagName) !== 'HoeDirt') continue;
      n++;
      const w = P.child(tfNode, 'wetness');
      if (w) cmds.push(new SDV.Command.Text(w, '1'));
      else { const nd = currentCtx.doc.createElement('wetness'); nd.textContent = '1'; cmds.push(new SDV.Command.InsertAfter(tfNode.lastChild, nd)); }
    }
    if (!n) { currentApi.toast('没有可浇水的耕地'); return; }
    currentEngine.execute(new SDV.Command.Composite('全部耕地浇水', cmds));
    softStatus(); drawCanvas(panel, c); renderInspect(panel, c); currentApi.toast('已浇水 ' + n + ' 块耕地');
  }

  // ---------- 物品面板（可搜索）----------
  function buildPalette(panel) {
    const list = panel.querySelector('#palette-list'); if (!list) return;
    renderPaletteList(panel);
  }
  function renderPaletteList(panel) {
    const list = panel.querySelector('#palette-list'); if (!list) return;
    const qEl = panel.querySelector('#palette-search');
    const q = (qEl && qEl.value ? qEl.value : '').trim().toLowerCase();
    const items = SDV.items || [];
    let pool = items;
    if (q) pool = items.filter((it) => String(it.id).includes(q) || (it.zh || '').toLowerCase().includes(q) || (it.en || '').toLowerCase().includes(q));
    pool = pool.slice(0, 400);
    list.innerHTML = pool.map((it) => `<div class="pal-item ${String(it.id) === M.itemId ? 'on' : ''}" data-id="${esc(it.id)}">
      <span class="pal-ic" style="background:${objColor(it.id)}">${(it.zh || it.en || '?').slice(0, 1)}</span>
      <span class="pal-name">${esc(it.zh || it.en)}</span><span class="pal-id">#${esc(it.id)}</span></div>`).join('') || '<div class="empty">无匹配</div>';
    list.querySelectorAll('.pal-item').forEach((el) => el.addEventListener('click', () => {
      M.itemId = el.dataset.id;
      const inp = panel.querySelector('#f-item'); if (inp) inp.value = M.itemId;
      list.querySelectorAll('.pal-item').forEach((x) => x.classList.remove('on'));
      el.classList.add('on');
    }));
  }

  // ---------- 工具函数 ----------
  function softStatus() {
    const st = document.getElementById('st-changes'); if (st && currentEngine) st.textContent = '改动 ' + currentEngine.changes.length;
    const undo = document.getElementById('btnUndo'); if (undo && currentEngine) undo.disabled = currentEngine.undoStack.length === 0;
    const redo = document.getElementById('btnRedo'); if (redo && currentEngine) redo.disabled = currentEngine.redoStack.length === 0;
  }
  function objColor(id) {
    let h = 0; const s = String(id);
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360;
    return `hsl(${h},55%,55%)`;
  }
  const TOOL_ZH = { view: '查看/平移', place: '放置物品', rmobj: '移除物品', paint: '绘制地形' };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m])); }

  SDV.modules.farm = { id: 'farm', title: '农场', render };
})(typeof window !== 'undefined' ? window : this);
