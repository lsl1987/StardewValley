/* xmlio.js — 加载 / 序列化 / 备份 / 分配 ID
 * 字节级规范（P1 原则，详细设计 §1.1）：
 *   BOM(EF BB BF) + <?xml version="1.0" encoding="utf-8"?> + 根元素(同时带 xmlns:xsi 与 xmlns:xsd) + 无尾换行
 */
(function (root) {
  const SDV = (root.SDV = root.SDV || {});
  const NS = SDV.NS;
  const P = SDV.P;

  class SaveParseError extends Error {}
  SDV.SaveParseError = SaveParseError;

  function loadFromBuffer(buf, fileName) {
    let bytes = new Uint8Array(buf);
    let hasBOM = false;
    if (bytes[0] === 0xEF && bytes[1] === 0xBB && bytes[2] === 0xBF) {
      hasBOM = true;
      bytes = bytes.subarray(3);
    }
    const text = new TextDecoder('utf-8').decode(bytes);
    const doc = new DOMParser().parseFromString(text, 'application/xml');
    if (doc.querySelector('parsererror')) {
      throw new SaveParseError('XML 解析失败：' + doc.querySelector('parsererror').textContent);
    }
    const r = doc.documentElement;
    if (r.tagName !== 'SaveGame') {
      throw new SaveParseError('根元素不是 <SaveGame>，而是 <' + r.tagName + '>');
    }
    if (!r.getAttribute('xmlns:xsi')) r.setAttributeNS(NS.XMLNS, 'xmlns:xsi', NS.XSI);
    if (!r.getAttribute('xmlns:xsd')) r.setAttributeNS(NS.XMLNS, 'xmlns:xsd', NS.XSD);

    const player = P.child(r, 'player');
    const locations = new Map();
    const locationOrder = [];
    const locs = P.child(r, 'locations');
    if (locs) {
      for (const c of locs.children) {
        const nm = P.childText(c, 'name');
        if (nm) { locations.set(nm, c); locationOrder.push(nm); }
      }
    }
    const gameVersion = P.childText(r, 'gameVersion') || '';
    const latestId = BigInt(P.childText(r, 'latestID') || '0');

    return {
      doc, root: r, player, locations, locationOrder,
      fileName: fileName || 'save', hasBOM, gameVersion, latestId,
      fileHandle: null, isDirty: false,
    };
  }

  // 核心：DOM 树 → 字节（原地序列化，不做格式化）
  function serialize(ctx) {
    let s = new XMLSerializer().serializeToString(ctx.doc);
    if (!s.startsWith('<?xml')) {
      s = '<?xml version="1.0" encoding="utf-8"?>' + s;
    }
    // 自闭合标签规范化为带空格形式（<tag />），对齐游戏 C# XmlSerializer 导出格式
    s = s.replace(/<([a-zA-Z][\w:\-]*)((?:[^>"']|"[^"]*"|'[^']*')*?)\/>/g, '<$1$2 />');
    const body = new TextEncoder().encode(s);
    const out = new Uint8Array(body.length + 3);
    out[0] = 0xEF; out[1] = 0xBB; out[2] = 0xBF; // BOM
    out.set(body, 3);
    return out;
  }

  function download(bytes, name) {
    // 关键：Blob 不设置 text/xml，否则 Chrome/Safari 会强制追加 .xml 后缀。
    // 星露谷存档本身无后缀，文件名须与存档文件夹完全一致，因此保持原始文件名（无后缀）。
    const blob = new Blob([bytes]);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  async function backup(ctx, bytes) {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const name = `${ctx.fileName}.${stamp}.bak`;
    // File System Access：尝试写到同目录（需目录句柄，缺失时降级为下载）
    if (ctx.dirHandle && ctx.fileHandle) {
      try {
        const fh = await ctx.dirHandle.getFileHandle(name, { create: true });
        const w = await fh.createWritable();
        await w.write(bytes); await w.close();
        return name;
      } catch (e) { /* 降级 */ }
    }
    download(bytes, name);
    return name;
  }

  async function save(ctx) {
    const bytes = serialize(ctx);
    try { await backup(ctx, bytes); } catch (e) { console.warn('[xmlio] 备份失败', e); }
    // 游戏就绪文件名：去掉可能误带的 .xml 后缀（星露谷存档无后缀，文件名须与文件夹一致）
    const gameName = ctx.fileName.replace(/\.xml$/i, '');
    // 原地写回：仅当通过「打开存档」取得文件句柄、且句柄名本身不含 .xml 时才安全
    if (ctx.fileHandle && !/\.xml$/i.test(ctx.fileHandle.name)) {
      try {
        const w = await ctx.fileHandle.createWritable();
        await w.write(bytes); await w.close();
        ctx.isDirty = false;
        SDV.bus.emit('saved', { ctx, path: ctx.fileHandle.name });
        return { ok: true, path: ctx.fileHandle.name, viaDownload: false, gameReady: true };
      } catch (e) { /* 权限不足或句柄失效，降级为下载 */ }
    }
    download(bytes, gameName);
    ctx.isDirty = false;
    SDV.bus.emit('saved', { ctx, path: gameName });
    return { ok: true, path: gameName, viaDownload: true, gameReady: !/\.xml$/i.test(gameName) };
  }

  function allocId(ctx) {
    ctx.latestId += 1n;
    const el = P.child(ctx.root, 'latestID');
    if (el) el.textContent = String(ctx.latestId);
    return ctx.latestId;
  }

  SDV.xmlio = { loadFromBuffer, serialize, save, backup, allocId, download, SaveParseError };
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
