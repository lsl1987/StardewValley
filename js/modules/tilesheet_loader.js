/*!
 * Tilesheet loader — 用 xnb.js 1.3.0 解析 SDV 真实游戏 tilesheet
 *
 * 加载流程（用户点"加载游戏 Tilesheet"按钮触发）：
 *   1. showDirectoryPicker() 让用户选 <Stardew Valley>/Content/ 目录
 *   2. 递归扫描整个 Content/ 目录，收集所有 *.xnb 真实路径
 *   3. 对每个目标文件，用 FSAPI 取 File，调 xnb.unpackToContent(file)
 *      —— xnb.js 1.3.0 原生支持 SDV 1.6（formatVersion 5 + hiDef + LZX），
 *         对 Texture2D 直接返回 PNG Blob（result.content 即 Blob，result.type==='Texture2D'）
 *   4. 把 PNG Blob 包成 HTMLImageElement（drawImage 用），并存入 IndexedDB（value=PNG Blob）
 *   5. 暴露 SDV.tilesheets.get(path) → HTMLImageElement（path 支持 1.5→1.6 别名翻译）
 *
 * 复用：下次启动时优先从 IndexedDB 读取，只有缓存里没有的才重新解 XNB。
 *
 * 注意：npm xnb@1.3.0 的 es5/js/min/module 浏览器构建都是过期 1.2.1（无法解 1.6），
 *       仅 xnb.cjs 是真实 1.3.0；本仓库 js/lib/xnb.es5.min.js 是由 xnb.cjs 包裹成的
 *       浏览器 UMD 构建（见 tools 下的生成脚本），请勿直接用 npm tarball 里的同名文件覆盖。
 */
(function (SDV) {
  'use strict';

  // 需要的 XNB 文件（相对 Content/ 目录，已对齐 Stardew Valley 1.6 真实文件名）
  const WANTED = [
    // 可渲染的原生农场地图（TBin，不是 texture）。按 whichFarm 选择。
    'Maps/Farm.xnb', 'Maps/Farm_Fishing.xnb', 'Maps/Farm_Foraging.xnb',
    'Maps/Farm_Mining.xnb', 'Maps/Farm_Combat.xnb', 'Maps/Farm_FourCorners.xnb', 'Maps/Farm_Ranching.xnb',
    'Maps/paths.xnb', 'Maps/spring_outdoorTileSheet_extra.xnb',
    'Maps/summer_outdoorTileSheet_extra.xnb', 'Maps/fall_outdoorTileSheet_extra.xnb',
    'Maps/winter_outdoorTileSheet_extra.xnb', 'Maps/spring_outdoorsTileSheet2.xnb',
    // 大地块（1.6 移到了 Maps/，按季节）
    'Maps/spring_outdoorsTileSheet.xnb',
    'Maps/summer_outdoorsTileSheet.xnb',
    'Maps/fall_outdoorsTileSheet.xnb',
    'Maps/winter_outdoorsTileSheet.xnb',
    // 作物
    'TileSheets/crops.xnb',
    // 树（1.6 移到 TerrainFeatures/tree1_{season}.xnb）
    'TerrainFeatures/tree1_spring.xnb',
    'TerrainFeatures/tree1_summer.xnb',
    'TerrainFeatures/tree1_fall.xnb',
    'TerrainFeatures/tree1_winter.xnb',
    'TerrainFeatures/tree2_spring.xnb',
    'TerrainFeatures/tree2_summer.xnb',
    'TerrainFeatures/tree2_fall.xnb',
    'TerrainFeatures/tree2_winter.xnb',
    'TerrainFeatures/tree3_spring.xnb',
    'TerrainFeatures/tree3_fall.xnb',
    'TerrainFeatures/tree3_winter.xnb',
    'TerrainFeatures/tree8_spring.xnb',
    'TerrainFeatures/tree8_summer.xnb',
    'TerrainFeatures/tree8_fall.xnb',
    'TerrainFeatures/tree8_winter.xnb',
    'TerrainFeatures/tree_palm.xnb',
    'TerrainFeatures/tree_palm2.xnb',
    'TerrainFeatures/mushroom_tree.xnb',
    'TileSheets/fruitTrees.xnb',
    // 物件（1.6 全部合并到 springobjects.xnb）
    'Maps/springobjects.xnb',
    'TileSheets/Craftables.xnb',
    // 栅栏（1.6 移到 LooseSprites/FenceN.xnb）
    'LooseSprites/Fence1.xnb',
    'LooseSprites/Fence2.xnb',
    'LooseSprites/Fence3.xnb',
    'LooseSprites/Fence5.xnb',
    // 草/装饰
    'TerrainFeatures/grass.xnb',
    // 耕地（1.6 是 TerrainFeatures/hoeDirt.xnb，注意大写 D）
    'TerrainFeatures/hoeDirt.xnb',
    // 地板（1.6 是 TileSheets/Floors.xnb，注意大写 F）
    'TileSheets/Floors.xnb',
    // 家具 / 工具（参考用，室内模块可能用到）
    'TileSheets/furniture.xnb', 'TileSheets/tools.xnb',
    // 建筑（每建筑一文件，不存在的会在 findMatch 阶段被 skip）
    'Buildings/Barn.xnb', 'Buildings/Big Barn.xnb', 'Buildings/Deluxe Barn.xnb',
    'Buildings/Coop.xnb', 'Buildings/Big Coop.xnb', 'Buildings/Deluxe Coop.xnb',
    'Buildings/Greenhouse.xnb', 'Buildings/Silo.xnb',
    'Buildings/Shed.xnb', 'Buildings/Big Shed.xnb',
    'Buildings/Stable.xnb', 'Buildings/Well.xnb',
    'Buildings/Mill.xnb', 'Buildings/Slime Hutch.xnb',
    'Buildings/Fish Pond.xnb', 'Buildings/Shipping Bin.xnb', 'Buildings/Pet Bowl.xnb',
    'Buildings/Earth Obelisk.xnb', 'Buildings/Water Obelisk.xnb',
    'Buildings/Desert Obelisk.xnb', 'Buildings/Island Obelisk.xnb',
    'Buildings/Gold Clock.xnb',
    'Buildings/houses.xnb', 'Buildings/Log Cabin.xnb', 'Buildings/Stone Cabin.xnb',
    'Buildings/Plank Cabin.xnb', 'Buildings/Junimo Hut.xnb',
  ];

  // 旧版（1.5 时代）路径 → 1.6 真实路径 的别名表。
  // 渲染器（tile_coords.js / calibrate.js）里仍用老路径请求 get()，这里做兼容翻译，
  // 这样不用改动所有调用方也能命中 1.6 的真实贴图。
  const ALIAS = {
    'TileSheets/outdoors.xnb': 'Maps/spring_outdoorsTileSheet.xnb',
    'TileSheets/spring_outdoors.xnb': 'Maps/spring_outdoorsTileSheet.xnb',
    'TileSheets/summer_outdoors.xnb': 'Maps/summer_outdoorsTileSheet.xnb',
    'TileSheets/fall_outdoors.xnb': 'Maps/fall_outdoorsTileSheet.xnb',
    'TileSheets/winter_outdoors.xnb': 'Maps/winter_outdoorsTileSheet.xnb',
    'TileSheets/spring_trees.xnb': 'TerrainFeatures/tree1_spring.xnb',
    'TileSheets/summer_trees.xnb': 'TerrainFeatures/tree1_summer.xnb',
    'TileSheets/fall_trees.xnb': 'TerrainFeatures/tree1_fall.xnb',
    'TileSheets/winter_trees.xnb': 'TerrainFeatures/tree1_winter.xnb',
    'Maps/summerobjects.xnb': 'Maps/springobjects.xnb',
    'Maps/fallobjects.xnb': 'Maps/springobjects.xnb',
    'Maps/winterobjects.xnb': 'Maps/springobjects.xnb',
    'TileSheets/fences.xnb': 'LooseSprites/Fence1.xnb',
    'TileSheets/fences2.xnb': 'LooseSprites/Fence2.xnb',
    'TileSheets/fences3.xnb': 'LooseSprites/Fence3.xnb',
    'TileSheets/fences4.xnb': 'LooseSprites/Fence1.xnb',
    'TileSheets/fences5.xnb': 'LooseSprites/Fence5.xnb',
    'TileSheets/grass.xnb': 'TerrainFeatures/grass.xnb',
    'TileSheets/hoedirts.xnb': 'TerrainFeatures/hoeDirt.xnb',
    'TileSheets/floors.xnb': 'TileSheets/Floors.xnb',
  };

  // ---------- IndexedDB 缓存 ----------
  const DB_NAME = 'sdv_tilesheets';
  const STORE = 'tilesheets';
  let dbPromise = null;
  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((res, rej) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => res(req.result);
      req.onerror = () => rej(req.error);
    });
    return dbPromise;
  }
  async function cacheGet(relPath) {
    const db = await openDB();
    return new Promise((res) => {
      const tx = db.transaction(STORE, 'readonly');
      const req = tx.objectStore(STORE).get(relPath);
      req.onsuccess = () => res(req.result || null);
      req.onerror = () => res(null);
    });
  }
  async function cachePut(relPath, blob) {
    const db = await openDB();
    return new Promise((res) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(blob, relPath);
      tx.oncomplete = () => res();
      tx.onerror = () => res();
    });
  }
  async function cacheHasMany(relPaths) {
    const db = await openDB();
    return new Promise((res) => {
      const tx = db.transaction(STORE, 'readonly');
      const store = tx.objectStore(STORE);
      const out = {};
      let pending = relPaths.length;
      if (pending === 0) { res({}); return; }
      relPaths.forEach((p) => {
        const r = store.get(p);
        r.onsuccess = () => { out[p] = !!r.result; if (--pending === 0) res(out); };
        r.onerror = () => { out[p] = false; if (--pending === 0) res(out); };
      });
    });
  }

  // ---------- Texture2D → ImageBitmap ----------
  // xnb.js 的 Texture2DReader 解出：{ width, height, data: Uint8Array (RGBA8888) }
  // Texture2D.data 是已经解过 DXT 的 RGBA 字节（w*h*4）。Surface format 0/2 都按 RGBA 走。
  async function textureToBitmap(tex) {
    const { width, height, data } = tex;
    if (!data || !width || !height) return null;
    const ImageDataCtor = (typeof ImageData !== 'undefined') ? ImageData : null;
    let imageData;
    if (ImageDataCtor) {
      // 浏览器原生 ImageData
      imageData = new ImageDataCtor(new Uint8ClampedArray(data.buffer, data.byteOffset, data.byteLength), width, height);
    } else {
      // jsdom fallback
      imageData = { data: new Uint8ClampedArray(data.buffer, data.byteOffset, data.byteLength), width, height };
    }
    if (typeof createImageBitmap === 'function') {
      return await createImageBitmap(imageData);
    }
    // 退化：用 OffscreenCanvas / 普通 canvas
    const c = document.createElement('canvas'); c.width = width; c.height = height;
    const ctx = c.getContext('2d');
    if (ctx && ImageDataCtor) ctx.putImageData(imageData, 0, 0);
    return c;
  }

  // ---------- Blob/PNG → HTMLImageElement ----------
  // xnb.js 1.3.0 的 unpackToContent 对 Texture2D 直接返回 PNG Blob，
  // 这里把它包成 HTMLImageElement 供渲染器 drawImage 使用。
  function loadImage(url) {
    return new Promise((resolve) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => resolve(null);
      i.src = url;
    });
  }

  // ---------- 解析 WANTED：每个项目拆成 { rel, segments, filename, bare ----------
  function planWanted() {
    return WANTED.map((rel) => {
      const parts = rel.split('/');
      const filename = parts.pop();
      return { rel, segments: parts, filename, bare: filename.replace(/\.xnb$/i, '') };
    });
  }

  // ---------- xnb.js 兼容补丁 ----------
  // vendored xnb.es5.min.js 的 reader.isTypeOf 用 === 严格比对：
  //   return"Microsoft.Xna.Framework.Content.Texture2DReader"===t
  // 但 SDV 真实 XNB 文件的 reader 签名带 assembly 后缀：
  //   Microsoft.Xna.Framework.Content.Texture2DReader, Microsoft.Xna.Framework.Graphics, Version=4.0.0.0, ...
  // 严格比对必然失败 → 库回退到 getTypeInfo(undefined) → undefined.match(...) 抛出
  //   "Cannot read properties of undefined (reading 'match')"
  // 修法：把每个内置 reader 的 isTypeOf 改为「签名前缀包含」即可命中。
  // 该前置前缀来自 SDV 1.6 Content 实际文件签名，无破坏性。
  const READER_TYPE_PREFIXES = {
    ArrayReader:          'Microsoft.Xna.Framework.Content.ArrayReader',
    BmFontReader:         'Microsoft.Xna.Framework.Content.BmFontReader',
    BooleanReader:        'Microsoft.Xna.Framework.Content.BooleanReader',
    CharReader:           'Microsoft.Xna.Framework.Content.CharReader',
    DictionaryReader:     'Microsoft.Xna.Framework.Content.DictionaryReader',
    DoubleReader:         'Microsoft.Xna.Framework.Content.DoubleReader',
    EffectReader:         'Microsoft.Xna.Framework.Content.EffectReader',
    Int32Reader:          'Microsoft.Xna.Framework.Content.Int32Reader',
    ListReader:           'Microsoft.Xna.Framework.Content.ListReader',
    NullableReader:       'Microsoft.Xna.Framework.Content.NullableReader',
    RectangleReader:      'Microsoft.Xna.Framework.Content.RectangleReader',
    ReflectiveReader:     'Microsoft.Xna.Framework.Content.ReflectiveReader',
    SingleReader:         'Microsoft.Xna.Framework.Content.SingleReader',
    SpriteFontReader:     'Microsoft.Xna.Framework.Content.SpriteFontReader',
    StringReader:         'Microsoft.Xna.Framework.Content.StringReader',
    TBinReader:           'xTile.Pipeline.TideReader',
    Texture2DReader:      'Microsoft.Xna.Framework.Content.Texture2DReader',
    UInt32Reader:         'Microsoft.Xna.Framework.Content.UInt32Reader',
    Vector2Reader:        'Microsoft.Xna.Framework.Content.Vector2Reader',
    Vector3Reader:        'Microsoft.Xna.Framework.Content.Vector3Reader',
    Vector4Reader:        'Microsoft.Xna.Framework.Content.Vector4Reader',
  };
  function patchXnbIsTypeOf(xnb) {
    // xnb.js 1.3 暴露 Readers 静态表；早期版暴露顶层 readers 实例。两条都试。
    const tables = [];
    if (xnb.Readers) tables.push({ name: 'Readers', tbl: xnb.Readers });
    if (xnb.readers) tables.push({ name: 'readers', tbl: xnb.readers });
    let patched = 0;
    let details = [];
    for (const { name: tname, tbl } of tables) {
      for (const key of Object.keys(tbl)) {
        const prefix = READER_TYPE_PREFIXES[key];
        const reader = tbl[key];
        if (!prefix || !reader || typeof reader.isTypeOf !== 'function') continue;
        // 用 defineProperty 保证可写（应付未来版本冻结）
        try {
          Object.defineProperty(reader, 'isTypeOf', {
            configurable: true,
            enumerable: true,
            writable: true,
            value: function (t) {
              return typeof t === 'string' && t.indexOf(prefix) >= 0;
            },
          });
          patched++;
          details.push(key);
        } catch (e) {
          // 静默记录失败，下个 reader 继续
        }
      }
    }
    return { patched, details, tablesSeen: tables.map(function (t) { return t.name; }) };
  }

  // 递归扫描整目录：返回所有 .xnb 文件（含真实大小写、相对路径、handle）
  async function scanContentDir(rootHandle) {
    const files = []; // [{rel, name, lower, handle}]
    async function walk(dirHandle, prefix) {
      try {
        for await (const [name, handle] of dirHandle.entries()) {
          const rel = prefix ? prefix + '/' + name : name;
          if (handle.kind === 'directory') {
            await walk(handle, rel);
          } else if (handle.kind === 'file' && name.toLowerCase().endsWith('.xnb')) {
            files.push({ rel, name, lower: name.toLowerCase(), handle });
          }
        }
      } catch (e) {
        // 单个子目录权限受限就跳过整个子树（不影响其它）
      }
    }
    await walk(rootHandle, '');
    return files;
  }

// 在扫描结果里找最匹配 wanted 的文件（路径优先 → basename 兜底）
  // wanted: { rel, segments, filename, bare } from planWanted()
  // allFiles: [{ rel, name, lower, handle }]
  function findMatch(wanted, allFiles) {
    const wantedRelLower = wanted.rel.toLowerCase();
    const wantedFilenameLower = wanted.filename.toLowerCase();
    const wantedBareLower = wanted.bare.toLowerCase();
    const wantedSegsLower = wanted.segments.map((s) => s.toLowerCase());

    // 1) 完整路径完全匹配（lowercased）— 最佳
    const exact = allFiles.find((f) => f.rel.toLowerCase() === wantedRelLower);
    if (exact) return exact;

    // 2) 路径以 wanted segments 开头 + 文件名匹配 — 避免同名 XNB 跨子目录拿错
    if (wantedSegsLower.length > 0) {
      const pathMatch = allFiles.find((f) => {
        const fParts = f.rel.split('/');
        if (fParts.length !== wantedSegsLower.length + 1) return false;
        if (fParts[fParts.length - 1].toLowerCase() !== wantedFilenameLower) return false;
        for (let i = 0; i < wantedSegsLower.length; i++) {
          if (fParts[i].toLowerCase() !== wantedSegsLower[i]) return false;
        }
        return true;
      });
      if (pathMatch) return pathMatch;
    }

    // 3) 任意子目录里按 basename（lowercased + 去 .xnb）匹配
    const bareMatch = allFiles.find((f) => f.lower.replace(/\.xnb$/i, '') === wantedBareLower);
    if (bareMatch) return bareMatch;

    // 4) 子串兜底（最不优先，可能拿错文件）
    const subMatch = allFiles.find((f) => f.lower.includes(wantedBareLower));
    if (subMatch) return subMatch;

    return null;
  }

  // ---------- 主入口 ----------
  // dirHandle: FileSystemDirectoryHandle，用户选的 <Stardew Valley>/Content/
  // opts: { onProgress({done,total,current}) }
  async function loadFromContentDir(dirHandle, opts) {
    if (!dirHandle) throw new Error('未提供目录句柄');
    const _xnb = (typeof XNB !== 'undefined') ? XNB
                : (typeof xnb !== 'undefined') ? xnb
                : null;
    if (!_xnb) {
      throw new Error('xnb.js 未加载：JS 上下文里找不到 XNB / xnb 全局（确认 js/lib/xnb.es5.min.js 已在 index.html 引用）');
    }
    // xnb.js 1.3.0 原生支持 SDV 1.6（formatVersion 5 + hiDef + LZX），
    // 不再需要 1.2.1 时代的 isTypeOf 前缀补丁；该补丁在 1.3.0 下反而可能干扰解析，故停用。
    const patchRes = { patched: 0, details: [], tablesSeen: [] };
    const diag = (SDV && SDV.diaglog) ? SDV.diaglog : null;
    const dirName = (dirHandle && dirHandle.name) ? dirHandle.name : '(目录)';
    if (diag) {
      diag.info('tilesheet', '_xnb 全局名 = ' + ((typeof XNB !== 'undefined') ? 'XNB' : ((typeof xnb !== 'undefined') ? 'xnb' : 'none')));
      diag.info('tilesheet', 'xnb.Readers = ' + ((_xnb.Readers && 'present(' + Object.keys(_xnb.Readers).length + ')') || 'absent'));
      diag.info('tilesheet', 'xnb.readers = ' + ((_xnb.readers && 'present(' + Object.keys(_xnb.readers).length + ')') || 'absent'));
      diag.info('tilesheet', 'patch 试图覆盖的表 = ' + JSON.stringify(patchRes.tablesSeen));
      diag.info('tilesheet', 'patch 成功覆盖的 reader 数 = ' + patchRes.patched + (patchRes.details.length ? ' [' + patchRes.details.join(', ') + ']' : ''));
      const t2d = _xnb.Readers && _xnb.Readers.Texture2DReader;
      if (t2d) {
        const probe = 'Microsoft.Xna.Framework.Content.Texture2DReader, Microsoft.Xna.Framework.Graphics, Version=4.0.0.0, Culture=neutral, PublicKeyToken=842cf8be1de50553';
        const matched = t2d.isTypeOf(probe);
        diag.info('tilesheet', 'Texture2DReader.isTypeOf(SDV 真实签名) → ' + matched);
      } else {
        diag.warn('tilesheet', 'Texture2DReader 在 xnb.Readers 中找不到！');
      }
      diag.info('tilesheet', '准备扫描 Content dir = ' + dirName);
    }
    if (patchRes.patched > 0 && diag) diag.info('tilesheet', '已为 ' + patchRes.patched + ' 个 xnb.js reader 应用 isTypeOf 前缀补丁');
    if (typeof opts === 'function') opts = { onProgress: opts };
    opts = opts || {};
    const onProgress = opts.onProgress || (() => {});

    onProgress({ done: 0, total: 1, current: '扫描 Content 目录…' });
    const allFiles = await scanContentDir(dirHandle);
    const totalFound = allFiles.length;
    onProgress({ done: 0, total: planWanted().length, current: '在 ' + dirName + ' 中扫描到 ' + totalFound + ' 个 XNB' });

    const plan = planWanted();
    const have = await cacheHasMany(plan.map((p) => p.rel));
    let cachedCount = 0;
    for (const k of Object.keys(have)) if (have[k]) cachedCount++;
    const toFetch = plan.filter((p) => !have[p.rel]);

    if (toFetch.length === 0) {
      onProgress({ done: plan.length, total: plan.length, current: '全部已缓存' });
      await SDV.tilesheets._rehydrate();
      return { loaded: 0, cached: cachedCount, failed: 0, errors: [], found: totalFound, skipped: [], dirName };
    }

    const errors = [];
    const skipped = [];
    let succeeded = 0;
    let done = 0;

    for (const item of toFetch) {
      onProgress({ done, total: plan.length, current: item.rel });
      let _first8Bytes = null;
      let _fileSize = null;
      let _headerSummary = '';
      try {
        // 多策略匹配 — 不再依赖子句柄权限
        const found = findMatch(item, allFiles);
        if (!found) {
          skipped.push(item.rel);
          throw new Error('目录 "' + dirName + '" 中找不到该文件（可能选错目录，或游戏版本不带该贴图）');
        }

        const file = await found.handle.getFile();
        _fileSize = file.size;
        const buf = await file.arrayBuffer();
        // 抓 XNB header 前 8 字节：XNB 格式头为 'XNB' + 平台字节(0x??) + 版本字节 + flags(7-bit encoded int)
        const u8 = new Uint8Array(buf);
        _first8Bytes = u8.length >= 8 ?
          Array.from(u8.subarray(0, 8)).map(function (b) { return (b < 16 ? '0' : '') + b.toString(16); }).join(' ')
          : '(too small)';
        // 解析 header 字段（XNB 不是 ASCII 大小写敏感）
        _headerSummary = '';
        if (u8.length >= 6 && u8[0] === 0x58 && u8[1] === 0x4E && u8[2] === 0x42) {
          const magic = 'XNB';
          const platform = u8[3]; // 0x77=Windows, 0x78=macOS/Linux ('x'), 0x6d=iOS ('m'), 0x70=PlayStation ('p')
          const version = u8[4];
          const flags = u8[5];
          const lzx = (flags & 0x01) ? '是' : '否';
          const hidef = (flags & 0x80) ? '是' : '否';
          _headerSummary = ' magic=' + magic + ' platform=' + platform + ' (' + String.fromCharCode(platform) + ')' +
            ' version=' + version + ' flags=' + flags + ' LZX=' + lzx + ' hiDef=' + hidef;
        } else {
          _headerSummary = ' 非 XNB 头（[' + u8[0].toString(16) + '][' + u8[1].toString(16) + '][' + u8[2].toString(16) + ']）';
        }
        // 更细粒度捕获 stack：分别包 XNB 解析 / Texture 转换 / PNG 编码
        let result;
        try {
          result = await _xnb.unpackToContent(file);
        } catch (xnbErr) {
          // 详细捕获 xnb.js 内部错误（含 stack）
          throw new Error('xnb.unpackToContent 抛错: ' + (xnbErr.message || String(xnbErr)) +
            _headerSummary + ' · 大小=' + _fileSize + ' · 头部=' + _first8Bytes + ' · stack=' + (xnbErr && xnbErr.stack ? xnbErr.stack.split('\n').slice(0, 8).join(' | ') : '(no stack)'));
        }
        // xnb.js 1.3.0 对 Texture2D 直接返回 PNG Blob（result.content 即 Blob，result.type === 'Texture2D'）
        if (!result || !result.content) {
          throw new Error('XNB 解析返回空（type=' + (result && result.type) + '），xnb.js 1.3.0 可能不支持该 XNB 格式');
        }
        const blob = result.content;
        if (!(typeof blob === 'object' && typeof blob.size === 'number')) {
          throw new Error('XNB 解析结果 content 不是 Blob（type=' + (result && result.type) + '），无法转成图片');
        }
        // 地图 XNB 解开后是 tBIN 二进制；保留为结构化地图，不要当 PNG 解码。
        if (result.type === 'TBin') {
          if (!SDV.tbin) throw new Error('tBIN 解析器未加载');
          const map = SDV.tbin.parse(await blob.arrayBuffer());
          SDV.gameMaps = SDV.gameMaps || new Map();
          SDV.gameMaps.set(item.rel, map);
          succeeded++;
          done++;
          continue;
        }
        const url = URL.createObjectURL(blob);
        const img = await loadImage(url);
        URL.revokeObjectURL(url);
        if (!img) throw new Error('Image 加载失败（blob 可能损坏，大小=' + blob.size + '）');
        const w = img.naturalWidth, h = img.naturalHeight;
        if (!w || !h) throw new Error('图片尺寸异常（' + w + '×' + h + '）');
        await cachePut(item.rel, blob);
        // 把 PNG 转成 HTMLImageElement 放进内存缓存（让 blitTile 的 sheet.complete 检查通过）
        SDV.tilesheets._cache.set(item.rel, img);
        SDV.tilesheets._meta.set(item.rel, { width: w, height: h });
        succeeded++;
      } catch (e) {
        const reason = e.message || String(e);
        const detail = { rel: item.rel, reason: reason, fileSize: _fileSize, head: _first8Bytes };
        if (errors.length < 50) errors.push(detail);
        console.warn('[tilesheet] 失败：', item.rel, '—', reason, '· 大小', _fileSize, '· 头部', _first8Bytes);
        if (diag) {
          if (errors.length <= 5) {
            // 第一条失败：把完整 stack 打出来（让我们看清真实根因）
            diag.err('tilesheet', '失败 #' + errors.length + ' ' + item.rel + ' — ' + reason + ' · 大小=' + _fileSize + ' · 头部=' + _first8Bytes);
            if (e && e.stack) diag.err('tilesheet.stack', e.stack);
          } else if (errors.length === 6) {
            diag.warn('tilesheet', '...还有更多失败，前 5 条已详细记录，后续只记 rel+reason');
          }
          if (errors.length <= 50) {
            diag.tagged('tilesheet.fail', errors.length <= 5 ? 'error' : 'warn', [item.rel + ' | ' + (reason.length > 240 ? reason.slice(0, 240) + '…' : reason) + ' | size=' + _fileSize + ' | head=' + _first8Bytes + ' | hdr=' + _headerSummary]);
          }
        }
      }
      done++;
    }
    if (diag) {
      diag.info('tilesheet.summary',
        '完成 — 总 WANTED=' + plan.length +
        ' 缓存=' + cachedCount +
        ' 新解=' + succeeded +
        ' 失败=' + errors.length +
        ' 跳过(未找到)=' + skipped.length +
        ' 扫描到=' + totalFound);
      if (errors.length > 0) {
        diag.warn('tilesheet', '首错: ' + errors[0].rel + ' — ' + (errors[0].reason || '').slice(0, 240));
      }
    }
    onProgress({ done, total: plan.length, current: '完成' });
    return { loaded: succeeded, cached: cachedCount, failed: errors.length, errors, found: totalFound, skipped, dirName };
  }

  // 启动时把缓存全部灌进内存 _cache
  async function rehydrate() {
    if (!SDV.tilesheets._cache) SDV.tilesheets._cache = new Map();
    if (!SDV.tilesheets._meta) SDV.tilesheets._meta = new Map();
    const db = await openDB();
    const tx = db.transaction(STORE, 'readonly');
    const store = tx.objectStore(STORE);
    const allKeys = await new Promise((r) => {
      const req = store.getAllKeys();
      req.onsuccess = () => r(req.result || []);
      req.onerror = () => r([]);
    });
    for (const key of allKeys) {
      if (SDV.tilesheets._cache.has(key)) continue;
      try {
        const blob = await new Promise((r) => {
          const req = store.get(key);
          req.onsuccess = () => r(req.result || null);
          req.onerror = () => r(null);
        });
        if (!blob) continue;
        const url = URL.createObjectURL(blob);
        const img = await new Promise((r) => {
          const i = new Image();
          i.onload = () => r(i);
          i.onerror = () => r(null);
          i.src = url;
        });
        if (img) {
          SDV.tilesheets._cache.set(key, img);
          SDV.tilesheets._meta.set(key, { width: img.naturalWidth, height: img.naturalHeight });
        }
      } catch (e) {
        console.warn('缓存重载失败', key, e);
      }
    }
  }

  // 暴露 SDV.tilesheets
  SDV.tilesheets = {
    _cache: new Map(),   // relPath -> HTMLImageElement
    _meta: new Map(),     // relPath -> { width, height }
    /**
     * 取一张 tilesheet（HTMLImageElement），按 Content/ 相对路径
     * 如 SDV.tilesheets.get('TileSheets/outdoors.xnb')
     * 别名 getImageSheet(path)
     */
    get(relPath) {
      // 先按别名翻译旧路径 → 1.6 真实路径
      const key = ALIAS[relPath] || ALIAS[relPath.replace(/\.xnb$/i, '')] || relPath;
      if (this._cache.has(key)) return this._cache.get(key);
      if (this._cache.has(relPath)) return this._cache.get(relPath);
      // 尝试不带 .xnb 扩展名
      const noExt = relPath.replace(/\.xnb$/i, '');
      if (this._cache.has(noExt)) return this._cache.get(noExt);
      return null;
    },
    /** 拿 meta（width/height/tileSize） */
    meta(relPath) {
      const key = ALIAS[relPath] || ALIAS[relPath.replace(/\.xnb$/i, '')] || relPath;
      return this._meta.get(key) || this._meta.get(relPath) || this._meta.get(relPath.replace(/\.xnb$/i, '')) || null;
    },
    /** 是否已加载 */
    has(relPath) { return !!this.get(relPath); },
    /** 已加载数量 */
    get size() { return this._cache.size; },
    /** 总需求（WANTED 数组） */
    get planned() { return WANTED.slice(); },
    /** 从用户选中的 Content 目录加载 */
    loadFromContentDir,
    /** 从 IndexedDB 缓存恢复 */
    rehydrate,
    /** 清空缓存 */
    async clear() {
      const db = await openDB();
      await new Promise((r) => {
        const tx = db.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).clear();
        tx.oncomplete = () => r();
        tx.onerror = () => r();
      });
      this._cache.clear();
      this._meta.clear();
    },
  };

  // 由 Farm 模块按存档 whichFarm 取原生地图；地图不写进 IndexedDB，避免被当作图片重载。
  SDV.getFarmMap = function (whichFarm) {
    const names = ['Maps/Farm.xnb', 'Maps/Farm_Fishing.xnb', 'Maps/Farm_Foraging.xnb', 'Maps/Farm_Mining.xnb', 'Maps/Farm_Combat.xnb', 'Maps/Farm_FourCorners.xnb', 'Maps/Farm_Ranching.xnb'];
    return SDV.gameMaps && SDV.gameMaps.get(names[Number(whichFarm) || 0]);
  };

  // 内部：loadFromContentDir 完成后让 rehydrate 把已加载的也注册
  SDV.tilesheets._rehydrate = rehydrate;
})(window.SDV);
