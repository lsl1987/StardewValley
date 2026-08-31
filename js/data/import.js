/* data/import.js — Q7 游戏数据导入（全量百科）
 * 解析游戏目录 Content/Data/*.json（1.6 Entries 格式）与 Content/Strings/*.json（中文显示名），
 * 合并进 SDV.items / SDV.itemIndex，供 M6 手册检索。
 * 用法：SDV.parseGameData(files) → files: [{name, text}]，返回导入条数。
 */
(function (root) {
  const SDV = (root.SDV = root.SDV || {});

  // 已知数据表（文件名 → 类型），仅解析这些以控制范围
  const DATA_FILES = {
    'Objects.json': 'Object',
    'BigCraftables.json': 'BigCraftable',
    'Crops.json': 'Crop',
    'FruitTrees.json': 'FruitTree',
    'Weapons.json': 'Weapon',
    'Boots.json': 'Boots',
    'Hats.json': 'Hat',
    'Furniture.json': 'Furniture',
    'Fish.json': 'Fish',
    'Ring.json': 'Ring',
    'Rings.json': 'Ring',
  };

  // 1.6 复合键 → 数字 ID。
  // 例："StardewValley.Object, (BC)668" → "668"；纯数字 "430" → "430"。
  // 还原为数字 ID 才能与存档里的 parentSheetIndex / itemId 对应，被 M6 手册检索到。
  function idOf(key) {
    const m = key.match(/\(BC\)\s*(\d+)/i);
    if (m) return m[1];
    const m2 = key.match(/(\d+)\s*$/);
    if (m2) return m2[1];
    return key;
  }

  function parseGameData(files) {
    // 1) 中文显示名（来自 Content/Strings/*.json 的 DisplayNames，键与 Data 表一致）
    const zhMap = {};
    for (const f of files) {
      if (!/Strings[\\/][^\\/]+\.json$/i.test(f.name)) continue;
      try {
        const j = JSON.parse(f.text);
        const dn = j.DisplayNames || j.displayNames;
        if (dn) for (const [k, v] of Object.entries(dn)) zhMap[k] = v;
      } catch (e) { /* 忽略损坏的字符串文件 */ }
    }

    const out = [];
    const seenEn = new Set(); // 仅用于批内去重（同一英文名跨多份数据表只取一次）
    for (const f of files) {
      // 中文名文件已在上面消费，且其基名（如 Objects.json）会与数据表同名，
      // 必须跳过，否则会被当成数据表再解析一次，注入无意义的 "DisplayNames" 条目。
      if (/Strings[\\/][^\\/]+\.json$/i.test(f.name)) continue;
      const base = f.name.split(/[\\/]/).pop();
      const type = DATA_FILES[base];
      if (!type) continue;
      let j; try { j = JSON.parse(f.text); } catch (e) { continue; }
      const entries = j.Entries || j.entries || j;
      if (!entries || typeof entries !== 'object') continue;
      for (const [rawKey, e] of Object.entries(entries)) {
        if (!e || typeof e !== 'object') continue;
        const id = idOf(rawKey);
        const en = e.Name || e.DisplayName || rawKey;
        const enLow = String(en).toLowerCase();
        if (seenEn.has(enLow)) continue; // 批内同名去重
        // 中文名优先按原始键查，再按数字 ID 查，再按英文名查；
        // 内置 Data 的 DisplayName 若本身就是中文也直接采用。
        let zh = zhMap[rawKey] || zhMap[id] || zhMap[en];
        if (!zh && typeof e.DisplayName === 'string' && /[一-鿿]/.test(e.DisplayName)) zh = e.DisplayName;
        const entry = {
          id,
          zh: zh || en,
          en,
          category: e.Category != null ? String(e.Category) : '',
          type,
          price: Number(e.Price) || 0,
          stackMax: 999,
          description: e.Description || '',
        };
        seenEn.add(enLow);
        out.push(entry);
      }
    }

    // 2) 合并进 SDV.items：导入项按 ID 覆盖内置（导入优先，实现「全量百科 + 覆盖」）
    const map = new Map();
    for (const it of (SDV.items || [])) map.set(String(it.id), it);
    for (const it of out) map.set(String(it.id), it);
    SDV.items = Array.from(map.values());
    SDV.itemIndex = new Map();
    for (const it of SDV.items) SDV.itemIndex.set(String(it.id), it);
    SDV.itemsImportedCount = (SDV.itemsImportedCount || 0) + out.length;
    return out.length;
  }

  SDV.parseGameData = parseGameData;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
