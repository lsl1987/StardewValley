/* app.js — 启动装配 + 打开/保存/撤销 + 模块路由（详细设计 §7）
 * 模块注册：window.SDV.modules = { id: { title, render(api) } }
 * api 提供：ctx / engine / refresh() / apply(cmd) / set(path,val) / toast(msg)
 */
(function (root) {
  const SDV = root.SDV;
  const P = SDV.P;
  const $ = (s) => document.querySelector(s);

  const state = { ctx: null, engine: null, fileName: '', current: null };

  // ---------- 打开 / 保存 ----------
  async function openFile(file) {
    const buf = await file.arrayBuffer();
    state.fileName = file.name;
    state.ctx = SDV.xmlio.loadFromBuffer(buf, file.name);
    state.ctx.fileHandle = file.handle || null;
    state.engine = new SDV.PatchEngine(state.ctx);
    $('#fname').textContent = file.name;
    $('#btnSave').disabled = false;
    $('#btnExportXml').disabled = false;
    $('#drop-hint').style.display = 'none';
    SDV.app.refresh();
  }

  async function pickFile() {
    if (window.showOpenFilePicker) {
      try {
        // 不限制扩展名：星露谷存档本身无后缀（如 农场名_123456），必须能选到
        const [h] = await window.showOpenFilePicker({ excludeAcceptAllOption: false });
        const f = await h.getFile();
        f.handle = h;
        await openFile(f);
        return;
      } catch (e) { if (e.name === 'AbortError') return; }
    }
    $('#fileInput').click();
  }

  function seasonZh(s) { const m = SDV.enums.SEASONS.find((x) => x.v === s); return m ? m.zh : s; }

  // ---------- 通用 api（供各模块调用）----------
  const api = {
    get ctx() { return state.ctx; },
    get engine() { return state.engine; },
    toast(msg) { toast(msg); },
    // 执行一个 Command 并刷新
    apply(cmd) { if (cmd) { state.engine.execute(cmd); SDV.app.refresh(); } },
    // 便捷：设置文本节点（Text 命令）
    set(path, val) { return api.apply(P.setCommand(state.ctx, path, val)); },
    // 仅刷新摘要/状态栏/校验（不重建当前面板，用于输入过程中）
    softRefresh() { renderSummary(); renderStatus(); },
  };
  SDV.app = SDV.app || {};
  SDV.app.openFile = openFile;
  SDV.app.api = api;

  function renderSummary() {
    const c = state.ctx; if (!c) return;
    const el = $('#summary'); if (!el) return;
    const pc = (p) => P.getText(c, p);
    el.innerHTML = `
      <h3>存档摘要</h3>
      <div class="row"><label>游戏版本</label><span>${pc('SaveGame.gameVersion')}</span></div>
      <div class="row"><label>农场 / 玩家</label><span>${pc('SaveGame.player.farmName')} / ${pc('SaveGame.player.name')}</span></div>
      <div class="row"><label>时间</label><span>第 ${pc('SaveGame.year')} 年 ${seasonZh(pc('SaveGame.currentSeason'))} ${pc('SaveGame.dayOfMonth')} 日</span></div>
      <div class="row"><label>金币</label><span>${Number(pc('SaveGame.player.money')).toLocaleString()}</span></div>`;
  }

  function renderStatus() {
    const c = state.ctx; if (!c) return;
    $('#st-version').textContent = '版本 ' + P.getText(c, 'SaveGame.gameVersion');
    $('#st-date').textContent = `第${P.getText(c, 'SaveGame.year')}年 ${seasonZh(P.getText(c, 'SaveGame.currentSeason'))}${P.getText(c, 'SaveGame.dayOfMonth')}日`;
    $('#st-changes').textContent = '改动 ' + state.engine.changes.length;
    $('#st-size').textContent = '内存 ' + SDV.U.fmtBytes(new XMLSerializer().serializeToString(c.doc).length);
    $('#btnUndo').disabled = state.engine.undoStack.length === 0;
    $('#btnRedo').disabled = state.engine.redoStack.length === 0;
  }

  SDV.app.refresh = function () {
    if (state.current && SDV.modules[state.current]) {
      SDV.modules[state.current].render(api, $('#panel-' + state.current));
    }
    renderSummary();
    renderStatus();
  };

  function activateModule(name) {
    if (!SDV.modules[name]) { console.warn('未注册模块', name); return; }
    state.current = name;
    document.querySelectorAll('#nav button').forEach((x) => x.classList.toggle('active', x.dataset.mod === name));
    document.querySelectorAll('.panel').forEach((p) => p.classList.remove('active'));
    const panel = $('#panel-' + name);
    panel.classList.add('active');
    // noSave 模块（如手册）无需打开存档即可使用
    if (!state.ctx && !SDV.modules[name].noSave) { panel.innerHTML = '<div class="card"><div class="empty">请先打开存档文件（拖入或点「打开存档」）</div></div>'; return; }
    SDV.modules[name].render(api, panel);
  }
  SDV.app.activate = activateModule;
  SDV.app.openFile = openFile;

  // ---------- 工具栏事件 ----------
  $('#btnOpen').addEventListener('click', pickFile);
  $('#fileInput').addEventListener('change', (e) => { if (e.target.files[0]) openFile(e.target.files[0]); });
  $('#btnSave').addEventListener('click', async () => {
    const r = await SDV.xmlio.save(state.ctx);
    renderStatus();
    if (r.viaDownload) {
      toast('已下载保存：' + r.path + '（无后缀，可直接放入游戏存档目录）');
    } else {
      toast('已原地写回原文件：' + r.path + '（下次进游戏即生效）');
    }
  });
  // 导出 .xml 副本（仅供在编辑器/文本工具外查看，游戏不读取此后缀）
  $('#btnExportXml').addEventListener('click', async () => {
    if (!state.ctx) return;
    const name = state.ctx.fileName.replace(/\.xml$/i, '') + '.xml';
    SDV.xmlio.download(SDV.xmlio.serialize(state.ctx), name);
    toast('已导出 .xml 副本：' + name + '（仅查看用，游戏目录请放无后缀文件）');
  });
  $('#btnUndo').addEventListener('click', () => { state.engine.undo(); SDV.app.refresh(); });
  $('#btnRedo').addEventListener('click', () => { state.engine.redo(); SDV.app.refresh(); });
  if (typeof SDV.diaglog !== 'undefined') {
    SDV.diaglog.attachButton($('#btnDiag'));
  }

  document.querySelectorAll('#nav button').forEach((b) => {
    b.addEventListener('click', () => activateModule(b.dataset.mod));
  });

  // 拖拽打开
  const app = $('#app');
  ['dragover', 'drop'].forEach((ev) => app.addEventListener(ev, (e) => e.preventDefault()));
  app.addEventListener('drop', (e) => { const f = e.dataTransfer.files[0]; if (f) openFile(f); });

  // 快捷键
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); if (!$('#btnSave').disabled) $('#btnSave').click(); }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) { e.preventDefault(); if (!$('#btnUndo').disabled) $('#btnUndo').click(); }
    if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))) { e.preventDefault(); if (!$('#btnRedo').disabled) $('#btnRedo').click(); }
  });

  function toast(msg) {
    const t = document.createElement('div');
    t.textContent = msg;
    t.style.cssText = 'position:fixed;bottom:48px;left:50%;transform:translateX(-50%);background:var(--bg3);color:var(--fg);border:1px solid var(--border);padding:8px 16px;border-radius:8px;z-index:99;';
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 2200);
  }

  // ---------- 加载游戏 Tilesheet（100% 还原农场贴图）----------
  const btnLoadTiles = $('#btnLoadTiles');
  const stTiles = $('#st-tiles');
  async function updateTilesStatus() {
    if (!SDV.tilesheets) return;
    const n = SDV.tilesheets.size;
    const want = SDV.tilesheets.planned.length;
    if (n === 0) stTiles.textContent = '贴图：未加载（点上方"加载游戏贴图"）';
    else stTiles.textContent = '贴图：' + n + '/' + want + '（' + Math.round(100 * n / want) + '%）';
  }
  if (btnLoadTiles) {
    btnLoadTiles.addEventListener('click', async () => {
      if (!('showDirectoryPicker' in window)) {
        toast('你的浏览器不支持 File System Access API（请用 Chrome/Edge 打开本页面；macOS Safari 暂不支持）');
        return;
      }
      try {
        const dirHandle = await window.showDirectoryPicker({ id: 'sdv-content', mode: 'read' });
        btnLoadTiles.disabled = true;
        const oldText = btnLoadTiles.textContent;
        btnLoadTiles.textContent = '加载中…';
        stTiles.textContent = '贴图：解析中…';
        const result = await SDV.tilesheets.loadFromContentDir(dirHandle, (p) => {
          stTiles.textContent = '贴图：' + p.done + '/' + p.total + ' — ' + (p.current || '');
        });
        btnLoadTiles.textContent = oldText;
        btnLoadTiles.disabled = false;
        const totalOk = (result.cached || 0) + (result.loaded || 0);
        let msg = '已加载 ' + totalOk + ' 张 tilesheet（目录 "' + (result.dirName || '?') + '" / 缓存 ' + (result.cached||0) + ' / 新解 ' + (result.loaded||0);
        if (result.failed) msg += ' / 失败 ' + result.failed;
        if (result.skipped && result.skipped.length) msg += ' / 跳过 ' + result.skipped.length;
        msg += ')';
        if (typeof result.found === 'number') msg += ' — 扫描到 ' + result.found + ' 个 XNB';
        toast(msg);
        // 详细诊断：toast 链展示首错和首跳过的具体文件名
        if (result.errors && result.errors.length) {
          console.error('[tilesheet] 失败详情：', result.errors);
          console.error('[tilesheet] 跳过详情：', result.skipped);
          const e0 = result.errors[0];
          setTimeout(() => toast('⚠️ 首错：' + e0.rel + ' — ' + e0.reason, 8000), 2400);
        }
        if (result.skipped && result.skipped.length) {
          const sample = result.skipped.slice(0, 3).join(' / ');
          setTimeout(() => toast('📂 首跳过：' + sample + (result.skipped.length > 3 ? ' …等' + result.skipped.length + '项' : ''), 8000), 5400);
        }
        updateTilesStatus();
        // 触发农场模块重绘（如果当前在 M4）
        if (state && state.ctx && SDV.app && SDV.app.refresh) SDV.app.refresh();
      } catch (e) {
        if (e && e.name === 'AbortError') return; // 用户取消
        btnLoadTiles.disabled = false;
        btnLoadTiles.textContent = '🎨 加载游戏贴图';
        console.error(e);
        toast('加载失败：' + (e && e.message ? e.message : e));
        updateTilesStatus();
      }
    });
  }
  // 启动时尝试从 IndexedDB 缓存恢复（即使没按钮触发也能复用）
  if (SDV.tilesheets && SDV.tilesheets.rehydrate) {
    SDV.tilesheets.rehydrate().then(updateTilesStatus).catch(() => {});
  }

  // ---------- 贴图坐标校准面板 ----------
  const btnCalib = $('#btnCalib');
  if (btnCalib && SDV.calibrate) {
    btnCalib.addEventListener('click', () => SDV.calibrate.open());
  }

  // ---------- 导入游戏目录（Q7 全量百科）----------
  $('#btnImport').addEventListener('click', () => $('#dirInput').click());
  $('#dirInput').addEventListener('change', async (e) => {
    const all = Array.from(e.target.files);
    // 放宽匹配：任意深度下的 Data/*.json 或 Strings/*.json（兼容解包后的「Content (unpacked)」目录）
    const picked = all.filter((f) => /(^|[\\/])(Data|Strings)[\\/][^\\/]+\.json$/i.test(f.webkitRelativePath || f.name));
    const xnbCount = all.filter((f) => /\.xnb$/i.test(f.name) || /\.xnb$/i.test(f.webkitRelativePath || '')).length;
    if (!picked.length) {
      if (xnbCount) toast('检测到 ' + xnbCount + ' 个 .xnb 文件：星露谷 1.6 游戏数据默认是 .xnb 压缩包，需用 xnbcli / StardewXnbHack 解包为 .json 后才能导入（详见 README「游戏数据导入」）。');
      else toast('未找到 Data/*.json 或 Strings/*.json（请选择游戏根目录或其中的 Content 文件夹；支持解包后的「Content (unpacked)」目录）');
      return;
    }
    toast('正在解析 ' + picked.length + ' 个数据文件…');
    const files = [];
    for (const f of picked) files.push({ name: f.webkitRelativePath || f.name, text: await f.text() });
    const n = SDV.parseGameData(files);
    toast('已导入 ' + n + ' 条物品到百科（手册可检索）');
    if (state.current === 'manual') SDV.app.refresh();
  });

  // 默认进入「人物」模块
  SDV.app.activate('player');
})(typeof window !== 'undefined' ? window : this);
