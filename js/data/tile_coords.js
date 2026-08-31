/*!
 * Tile 坐标映射：存档字段 → tilesheet 上的 (sx, sy, sw, sh)
 *
 * 约定：
 *   - SDV tilesheet 基本 tile 大小 = 16×16（建筑 sprite 例外，按其本身像素）
 *   - 坐标用 {row, col, tileSize}（row/col 是 tile 序号，乘以 tileSize 得像素坐标）
 *   - getTileMeta(category, key) → {rel, sx, sy, sw, sh} | null
 *
 * 注意：以下坐标以 SDV 1.6 (smapi 3.x) 为准。如果发现偏差，
 * 只需改本文件对应行的 row/col，无需改渲染层。
 */
(function (SDV) {
  'use strict';

  const TILE = 16; // 大地块基本 tile 边长（草/水/路径/树/作物/栅栏）

  // ---------- 工具：根据 row/col/tileSize 算像素 sx/sy/size ----------
  function rc(row, col, ts) {
    ts = ts || TILE;
    return { sx: col * ts, sy: row * ts, sw: ts, sh: ts };
  }

  // ---------- 运行时坐标覆盖（校准面板写入，持久化到 localStorage） ----------
  // key 形如 'ground.GRASS_SPRING' / 'crop.486' / 'tree.1' / 'fence.Wood'
  // 值：地形类 {row,col}，作物/树/栅栏类只需 {row}（列由 stage/季节逻辑计算）
  const LS_KEY = 'sdv.tileCoords.overrides';
  function loadOverrides() {
    try {
      if (typeof localStorage === 'undefined') return {};
      const s = localStorage.getItem(LS_KEY);
      return s ? JSON.parse(s) : {};
    } catch (e) { return {}; }
  }
  function saveOverrides() {
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.setItem(LS_KEY, JSON.stringify(OVERRIDES));
    } catch (e) { /* 隐私模式等忽略 */ }
  }
  const OVERRIDES = loadOverrides();
  function applyRowCol(base, key) {
    const o = OVERRIDES[key];
    if (!o) return base;
    return {
      row: (o.row != null) ? o.row : base.row,
      col: (o.col != null) ? o.col : base.col,
    };
  }

  // ---------- 大地块：outdoors.xnb（512×2048，32×128） ----------
  // 行号基于 SDV 1.6 公开 modding 资料（含季节对应 *_outdoors.xnb）
  const OUTDOOR = {
    // 草：四个季节共用同一 (row,col)；季节配色由 *_outdoors.xnb 这张 sheet 决定，而非不同列。
    // 同一瓦片在各季节 sheet 中位置相同（布局一致，仅重新着色），故四季皆 (row0,col0)。
    GRASS_SUMMER:       { row:  0, col:  0 },
    GRASS_SPRING:       { row:  0, col:  0 },
    GRASS_FALL:         { row:  0, col:  0 },
    GRASS_WINTER:       { row:  0, col:  0 },
    GRASS_PATCHY:       { row:  1, col:  0 },
    GRASS_WEEDS:        { row:  1, col:  5 },
    GRASS_FLOWER_W:     { row:  1, col: 22 }, // 白花
    GRASS_FLOWER_Y:     { row:  1, col: 23 }, // 黄花
    GRASS_FLOWER_P:     { row:  1, col: 24 }, // 紫花
    GRASS_FLOWER_R:     { row:  1, col: 25 }, // 红花
    HOEDIRT_DRY:        { row:  3, col:  0 },
    HOEDIRT_WET:        { row:  3, col:  1 },
    HOEDIRT_FERT:       { row:  3, col:  2 },
    HOEDIRT_GROW:       { row:  3, col:  3 }, // 作物生长中显示
    PATH_WOOD:          { row:  4, col:  0 },
    PATH_STONE:         { row:  5, col:  0 },
    PATH_COBBLE:        { row:  6, col:  0 },
    PATH_GRAVEL:        { row:  7, col:  0 },
    PATH_CRYSTAL:       { row:  8, col:  0 },
    WATER_TOP:          { row: 10, col:  0 },
    WATER_MID:          { row: 10, col:  1 },
    WATER_BOT:          { row: 10, col:  2 },
    SAND:               { row: 12, col:  0 },
    CLIFF:              { row: 14, col:  0 },
    CLIFF_GRASS:        { row: 14, col:  1 },
    STONE:              { row: 16, col:  0 },
    STUMP:              { row: 16, col:  4 },
    MUSHROOM:           { row: 16, col: 14 },
    WEED:               { row: 16, col: 18 },
    TWIG:               { row: 16, col: 22 },
    GRASS_TUFT:         { row: 18, col:  0 },
  };

  // ---------- 栅栏：fences.xnb ----------
  // 每行是一种栅栏。每种栅栏有 4 个朝向（左/上/右/下 接头） + 4 个独立柱。
  // 这里我们按 8×n 网格处理：col 0..3 = 接头，col 4..7 = 柱
  const FENCE_TYPE_TO_ROW = {
    Wood: 0, Stone: 2, Iron: 4, Hardwood: 6, Gem: 8,
  };

  // ---------- 作物：crops.xnb（256×1024）----------
  // 存档的 HoeDirt.crop 里直接序列化了 rowInSpriteSheet，就是 crops.xnb 的行号。
  // 布局与 SDV 1.6 Crop.getSourceRect 一致：两列，每列 128px 宽；每个作物 16×32，
  // 5 个生长阶段 currentPhase 0..4 在列内横向排列。

  // ---------- 建筑：Buildings/<name>.xnb，每建筑一文件 ----------
  // srcW/srcH 是“建筑可视精灵”在原版纹理中的源矩形（16px 为 1 格）。部分纹理底部/右侧
  // 还带有油漆遮罩或多帧动画，必须裁掉，否则会把遮罩一并画出来。以下值按 SDV 1.6.15 实测
  // 纹理尺寸校准（与 stardew-valley-designer 的 SpritePage 尺寸一致）。
  const BUILDING = {
    Farmhouse:        { rel: 'Buildings/houses.xnb',           srcW: 160, srcH: 144 },
    Cabin:            { rel: 'Buildings/Log Cabin.xnb',        srcW:  80, srcH: 112 },
    'Log Cabin':      { rel: 'Buildings/Log Cabin.xnb',        srcW:  80, srcH: 112 },
    'Stone Cabin':    { rel: 'Buildings/Stone Cabin.xnb',      srcW:  80, srcH: 112 },
    'Plank Cabin':    { rel: 'Buildings/Plank Cabin.xnb',      srcW:  80, srcH: 112 },
    'Big Shed':       { rel: 'Buildings/Big Shed.xnb',         srcW: 112, srcH: 128 },
    Shed:             { rel: 'Buildings/Shed.xnb',             srcW: 112, srcH: 128 },
    Greenhouse:       { rel: 'Buildings/Greenhouse.xnb',       srcW: 240, srcH: 320 },
    Barn:             { rel: 'Buildings/Barn.xnb',             srcW: 112, srcH: 112 },
    'Big Barn':       { rel: 'Buildings/Big Barn.xnb',         srcW: 112, srcH: 112 },
    'Deluxe Barn':    { rel: 'Buildings/Deluxe Barn.xnb',      srcW: 112, srcH: 112 },
    Coop:             { rel: 'Buildings/Coop.xnb',             srcW:  96, srcH: 112 },
    'Big Coop':       { rel: 'Buildings/Big Coop.xnb',         srcW:  96, srcH: 112 },
    'Deluxe Coop':    { rel: 'Buildings/Deluxe Coop.xnb',      srcW:  96, srcH: 112 },
    Silo:             { rel: 'Buildings/Silo.xnb',             srcW:  48, srcH: 128 },
    Stable:           { rel: 'Buildings/Stable.xnb',           srcW:  64, srcH:  96 },
    Well:             { rel: 'Buildings/Well.xnb',             srcW:  48, srcH:  80 },
    Mill:             { rel: 'Buildings/Mill.xnb',             srcW:  64, srcH: 128 },
    'Slime Hutch':    { rel: 'Buildings/Slime Hutch.xnb',      srcW: 112, srcH: 112 },
    'Fish Pond':      { rel: 'Buildings/Fish Pond.xnb',        srcW:  80, srcH: 112 },
    'Shipping Bin':   { rel: 'Buildings/Shipping Bin.xnb',     srcW:  32, srcH:  32 },
    'Pet Bowl':       { rel: 'Buildings/Pet Bowl.xnb',         srcW:  96, srcH: 128 },
    'Earth Obelisk':  { rel: 'Buildings/Earth Obelisk.xnb',    srcW:  48, srcH: 128 },
    'Water Obelisk':  { rel: 'Buildings/Water Obelisk.xnb',    srcW:  48, srcH: 128 },
    'Desert Obelisk': { rel: 'Buildings/Desert Obelisk.xnb',   srcW:  48, srcH: 128 },
    'Island Obelisk': { rel: 'Buildings/Island Obelisk.xnb',   srcW:  48, srcH: 128 },
    'Gold Clock':     { rel: 'Buildings/Gold Clock.xnb',       srcW:  48, srcH:  80 },
    'Junimo Hut':     { rel: 'Buildings/Junimo Hut.xnb',       srcW:  64, srcH:  64 },
    'Pathoschild.TractorMod_Stable': { rel: null, srcW: 0, srcH: 0 },
    TractorMod_Stable: { rel: null, srcW: 0, srcH: 0 },
  };
  // 1.6 SaveGame uses compact runtime identifiers for several map-owned buildings.
  const BUILDING_ALIAS = { GreenhouseBuilding: 'Greenhouse', ShippingBin: 'Shipping Bin', PetBowl: 'Pet Bowl' };

  // ---------- 季节 → outdoors tilesheet 路径 ----------
  // 在 SDV 1.6，基础用 TileSheets/outdoors.xnb；季节性用 *_outdoors.xnb 覆盖草/装饰
  function outdoorRel(season) {
    // season: 'spring' | 'summer' | 'fall' | 'winter' | undefined
    if (!season) return 'TileSheets/outdoors.xnb';
    return 'TileSheets/' + season + '_outdoors.xnb';
  }

  // ---------- 公共 API ----------
  SDV.tileCoords = {
    TILE,
    OUTDOOR,
    FENCE_TYPE_TO_ROW,
    BUILDING,

    // 运行时校准覆盖（由校准面板写入；持久化于 localStorage）
    OVERRIDES,
    setOverride(id, rcObj) { OVERRIDES[id] = rcObj; saveOverrides(); },
    clearOverride(id) { delete OVERRIDES[id]; saveOverrides(); },
    clearAllOverrides() {
      Object.keys(OVERRIDES).forEach((k) => delete OVERRIDES[k]);
      saveOverrides();
    },

    /**
     * 地形 tile：返回 { rel, sx, sy, sw, sh, w, h }
     * kind: 'grass' | 'hoedirt' | 'water' | 'path' | 'sand' | 'cliff' | 'stone' | 'stump'
     * state: 用于 hoedirt: 'dry' | 'wet' | 'fert'
     * pathId: 用于 path: 'wood' | 'stone' | 'cobble' | 'gravel' | 'crystal'
     * flower: 用于 grass: 'w' | 'y' | 'p' | 'r'
     * season: 'spring'|'summer'|'fall'|'winter'，决定用哪个 *_outdoors.xnb
     */
    ground(opts) {
      const { kind, state, pathId, flower, season } = opts || {};
      const rel = outdoorRel(season);
      let key;
      if (kind === 'grass') {
        if (flower) key = 'GRASS_FLOWER_' + flower.toUpperCase();
        else if (season === 'winter') key = 'GRASS_WINTER';
        else if (season === 'spring') key = 'GRASS_SPRING';
        else if (season === 'fall') key = 'GRASS_FALL';
        else key = 'GRASS_SUMMER';
      } else if (kind === 'hoedirt') {
        if (state === 'wet' || state === 'watered') key = 'HOEDIRT_WET';
        else if (state === 'fert' || state === 'fertilized') key = 'HOEDIRT_FERT';
        else key = 'HOEDIRT_DRY';
      } else if (kind === 'water') key = 'WATER_MID';
      else if (kind === 'path') {
        const map = { wood: 'PATH_WOOD', stone: 'PATH_STONE', cobble: 'PATH_COBBLE', gravel: 'PATH_GRAVEL', crystal: 'PATH_CRYSTAL' };
        key = map[pathId] || 'PATH_WOOD';
      } else if (kind === 'sand') key = 'SAND';
      else if (kind === 'cliff') key = 'CLIFF';
      else if (kind === 'stone') key = 'STONE';
      else if (kind === 'stump') key = 'STUMP';
      else if (kind === 'mushroom') key = 'MUSHROOM';
      else if (kind === 'weed') key = 'WEED';
      else if (kind === 'grass_tuft') key = 'GRASS_TUFT';
      else return null;
      const r = OUTDOOR[key];
      if (!r) return null;
      const rc2 = applyRowCol(r, 'ground.' + key);
      return { rel, sx: rc2.col * TILE, sy: rc2.row * TILE, sw: TILE, sh: TILE };
    },

    /**
     * 建筑：返回 { rel, sx, sy, sw, sh, tilesWide, tilesHigh }
     */
    building(buildingType) {
      const key = BUILDING_ALIAS[buildingType] || buildingType;
      // 优先用从 Data/Buildings.json 生成的精确数据（含源矩形与 DrawOffset）。
      const bd = SDV.buildingsData && SDV.buildingsData[key];
      if (bd && bd.rel) {
        return { rel: bd.rel, sx: bd.sx || 0, sy: bd.sy || 0, sw: bd.sw, sh: bd.sh, dx: bd.dx || 0, dy: bd.dy || 0 };
      }
      const m = BUILDING[key];
      if (!m || !m.rel) return null;
      return {
        rel: m.rel, sx: 0, sy: 0, sw: m.srcW, sh: m.srcH,
      };
    },

    /**
     * 栅栏：fenceType + 朝向 → tilesheet 坐标
     * facing: 'h' | 'v' | 'corner' | 'post' | 't' (T 形)
     * neighborMask: bitmask N E S W (1=有邻居)
     * 默认：0 邻居（独立柱）
     */
    fence(opts) {
      const { type, neighborMask, isGate } = opts || {};
      const baseRow = FENCE_TYPE_TO_ROW[type] || 0;
      const o = OVERRIDES['fence.' + type];
      const row = (o && o.row != null) ? o.row : baseRow;
      // 列：col 0..3 = 接头/朝向，col 4..7 = 独立柱
      // 简化：按 neighborMask 判断连接数
      const n = (neighborMask || 0) & 0xF;
      const count = (n & 1) + ((n >> 1) & 1) + ((n >> 2) & 1) + ((n >> 3) & 1);
      const col = count >= 2 ? 0 : 4; // 简化版
      return { rel: 'TileSheets/fences.xnb', sx: col * TILE, sy: row * TILE, sw: TILE, sh: TILE };
    },

    /**
     * 作物：seedIndex + growthStage(0..4) → crops.xnb 坐标
     */
    crop(opts) {
      const { rowInSpriteSheet, stage } = opts || {};
      const row = Math.max(0, Number(rowInSpriteSheet) || 0);
      const phase = Math.max(0, Math.min(4, Number(stage) || 0));
      // crops.xnb 是 256×1024，两列各 128px；每个作物 16×32，5 个阶段横向排开。
      return {
        rel: 'TileSheets/crops.xnb',
        sx: (row % 2) * 128 + phase * 16,
        sy: Math.floor(row / 2) * 32,
        sw: 16, sh: 32,
      };
    },

    /**
     * 树：treeType(1=oak, 2=maple, 3=pine) + growthStage(0..4) + season
     * tilesheet: spring_trees / summer_trees / fall_trees / winter_trees
     */
    tree(opts) {
      const { treeType, growthStage, season } = opts || {};
      const stage = Math.max(0, Math.min(5, Number(growthStage) || 0));
      if (stage < 5) return null; // 幼苗暂由 AI 精灵兜底，成熟树走原版 3×5 大图
      const s = season || 'spring';
      // 树类型 → 纹理图集（对齐 Data/WildTrees.json）：每张 treeN 图集只含一种树。
      let rel, sx;
      if (treeType === 1) { rel = `TerrainFeatures/tree1_${s}.xnb`; sx = 0; }        // 橡树
      else if (treeType === 2) { rel = `TerrainFeatures/tree2_${s}.xnb`; sx = 0; }    // 枫树
      else if (treeType === 3) { rel = `TerrainFeatures/tree3_${s === 'summer' ? 'spring' : s}.xnb`; sx = 0; } // 松树（无夏图）
      else if (treeType === 6) { rel = 'TerrainFeatures/tree_palm.xnb'; sx = 0; }     // 桃花心木
      else if (treeType === 7) { rel = 'TerrainFeatures/mushroom_tree.xnb'; sx = 0; } // 蘑菇树
      else if (treeType === 8) { rel = `TerrainFeatures/tree8_${s}.xnb`; sx = 0; }    // 绿雨树
      else if (treeType === 9) { rel = 'TerrainFeatures/tree_palm2.xnb'; sx = 0; }    // 棕榈
      else return null;
      return { rel, sx, sy: 0, sw: 48, sh: 80 };
    },
  };
})(window.SDV);
