/*!
 * diaglog.js — 全局诊断日志（统一收口，告别截图 toast）
 *
 * 默认行为（v2）：只记录 error 级别（含 window.error / 未捕获 Promise），
 * 不再把 success / info / warn / log 写进诊断缓冲区，避免日志过大。
 *
 * 需要全量排查时，二选一：
 *   1. 网址加 ?diaglevel=debug  （debug | log | info | warn | error）
 *   2. localStorage['sdv.diaglog.level'] = 'debug'
 *   JS 内也可 SDV.diaglog.setLevel('debug')
 *
 * 注意：被过滤掉的非 error 日志仍会正常输出到浏览器 DevTools 控制台，
 * 只是不进诊断面板 / 复制文本 / localStorage，所以不影响你平时看控制台。
 *
 * 暴露 SDV.diaglog：
 *   .log/.info/.warn/.err(tag, ...args)     带标签的便捷入口
 *   .tagged(tag, level, args)                指定级别
 *   .getLines(n) / .getText(n) / .copy(n) / .download()
 *   .clear()                                 清空
 *   .setLevel(lv)                            运行时切换记录级别
 *   .attachButton(el, opts) / .openPanel(opts)
 */
(function (SDV) {
  'use strict';

  const CAP = 2000;
  const KEY = 'sdv.diaglog';
  const LEVEL_ORDER = ['debug', 'log', 'info', 'warn', 'error'];
  let recordFromIndex = LEVEL_ORDER.indexOf('error'); // 默认只记 error
  const lines = []; // [{ts, level, tag, msg}]

  // 缓存原生 console，避免包裹后递归调用
  const nativeConsole = {
    debug: (console.debug || console.log).bind(console),
    log: console.log.bind(console),
    info: (console.info || console.log).bind(console),
    warn: (console.warn || console.log).bind(console),
    error: (console.error || console.log).bind(console),
  };

  function readInitialLevel() {
    try {
      const url = new URLSearchParams(location.search).get('diaglevel');
      if (url && LEVEL_ORDER.indexOf(url) >= 0) return url;
      const ls = localStorage.getItem('sdv.diaglog.level');
      if (ls && LEVEL_ORDER.indexOf(ls) >= 0) return ls;
    } catch (_) {}
    return 'error';
  }

  function applyLevel(level) {
    const i = LEVEL_ORDER.indexOf(level);
    if (i >= 0) recordFromIndex = i;
  }
  applyLevel(readInitialLevel());

  function nowStr() {
    const d = new Date();
    function p(n) { return (n < 10 ? '0' : '') + n; }
    return p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds()) + '.' + String(d.getMilliseconds()).padStart(3, '0');
  }

  function safeStringify(args) {
    const out = [];
    for (let i = 0; i < args.length; i++) {
      const a = args[i];
      if (a === undefined) out.push('undefined');
      else if (a === null) out.push('null');
      else if (typeof a === 'string') out.push(a);
      else if (a instanceof Error) {
        out.push(a.name + ': ' + a.message + (a.stack ? '\n' + a.stack : ''));
      } else {
        try { out.push(JSON.stringify(a)); }
        catch (_) { try { out.push(String(a)); } catch (_) { out.push('[unserializable]'); } }
      }
    }
    return out.join(' ');
  }

  function push(level, tag, args) {
    const recorded = LEVEL_ORDER.indexOf(level) >= recordFromIndex;
    if (!recorded) {
      // 不进诊断缓冲区，但仍在 DevTools 正常输出，方便你平时看控制台
      const c = nativeConsole[level] || nativeConsole.log;
      try { c.apply(console, args); } catch (_) {}
      return;
    }
    const line = {
      ts: nowStr(),
      level,
      tag: tag || '',
      msg: safeStringify(args),
    };
    lines.push(line);
    if (lines.length > CAP) lines.splice(0, lines.length - CAP);
    try { localStorage.setItem(KEY, JSON.stringify(lines)); } catch (_) {}
    const c = nativeConsole[level] || nativeConsole.log;
    try { c.call(console, '[diaglog][' + level + '][' + line.ts + ']' + (tag ? '[' + tag + ']' : '') + ' ', line.msg); }
    catch (_) {}
  }

  // ---------- 包裹 console（非 error 不进缓冲区，避免日志过大）----------
  let installed = false;
  function installConsoleHooks() {
    if (installed || typeof console === 'undefined') return;
    installed = true;
    ['log', 'info', 'warn', 'error', 'debug'].forEach(function (lv) {
      const orig = console[lv];
      if (typeof orig !== 'function') return;
      console[lv] = function () {
        try { push(lv, '', Array.prototype.slice.call(arguments)); } catch (_) {}
        // 原生输出已在 push 内对未记录级别镜像；记录级别也已在 push 内镜像，
        // 这里不再重复调用 orig，避免重复打印。
      };
    });
  }

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return;
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) {
        lines.length = 0;
        for (const x of arr) if (x && typeof x.msg === 'string') lines.push(x);
      }
    } catch (_) {}
  }

  function getLines(n) {
    n = n || lines.length;
    return lines.slice(-n);
  }

  function getText(n) {
    return getLines(n).map(function (l) {
      return '[' + l.ts + '][' + l.level.toUpperCase() + ']' + (l.tag ? '[' + l.tag + ']' : '') + ' ' + l.msg;
    }).join('\n');
  }

  async function copy(n) {
    const text = getText(n);
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (_) {}
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.left = '-9999px';
    document.body.appendChild(ta); ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (_) {}
    document.body.removeChild(ta);
    return ok;
  }

  function download(filename) {
    filename = filename || ('sdv-diaglog-' + new Date().toISOString().replace(/[:.]/g, '-') + '.log');
    const text = getText();
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename; document.body.appendChild(a); a.click();
    setTimeout(function () { document.body.removeChild(a); URL.revokeObjectURL(url); }, 200);
  }

  function clear() {
    lines.length = 0;
    try { localStorage.removeItem(KEY); } catch (_) {}
  }

  // ---------- 内置诊断面板（无需外部 CSS）----------
  let panelOpen = false;
  function openPanel(opts) {
    opts = opts || {};
    const n = opts.lines || 500;
    if (panelOpen) { updatePanel(); return; }
    panelOpen = true;
    const overlay = document.createElement('div');
    overlay.className = 'overlay show';
    overlay.id = 'diaglogOverlay';
    overlay.innerHTML =
      '<div class="overlay-card" style="width:min(1100px,96vw);">' +
        '<div class="overlay-head">' +
          '<span>📋 诊断日志（仅 ERROR 级别 · 最近 ' + n + ' 条）</span>' +
          '<div style="display:flex;gap:8px;">' +
            '<button class="ghost" data-act="refresh">刷新</button>' +
            '<button class="ghost" data-act="copy">复制全部</button>' +
            '<button class="ghost" data-act="download">下载 .log</button>' +
            '<button class="ghost" data-act="clear">清空</button>' +
            '<button class="overlay-x" data-act="close">✕</button>' +
          '</div>' +
        '</div>' +
        '<div class="overlay-body" style="padding:0;">' +
          '<pre id="diaglogPre" style="margin:0;padding:12px;white-space:pre-wrap;word-break:break-all;font:12px/1.5 ui-monospace,Menlo,monospace;max-height:70vh;overflow:auto;background:#0a0a0a;color:#cfd8dc;"></pre>' +
        '</div>' +
        '<div style="padding:8px 12px;border-top:1px solid var(--border);font-size:11px;color:var(--fg-mute);">' +
          '当前只记录 ERROR（' + (LEVEL_ORDER.slice(recordFromIndex).join('/')) + '）。排查需要全量时，访问地址加 <code>?diaglevel=debug</code>，或运行 <code>SDV.diaglog.setLevel("debug")</code> · 复制后粘贴给我即可，不用再截图' +
        '</div>' +
      '</div>';
    document.body.appendChild(overlay);
    overlay.addEventListener('click', function (e) {
      const t = e.target;
      if (!(t instanceof HTMLElement)) return;
      const act = t.getAttribute('data-act');
      if (!act) return;
      if (act === 'close') { overlay.remove(); panelOpen = false; }
      else if (act === 'refresh') updatePanel();
      else if (act === 'copy') { copy(n).then(function (ok) { updatePanel(); }); }
      else if (act === 'download') { download(); }
      else if (act === 'clear') { clear(); updatePanel(); }
    });
    updatePanel();
  }

  function updatePanel() {
    const pre = document.getElementById('diaglogPre');
    if (!pre) return;
    pre.textContent = getText(500) || '（暂无可记录的 ERROR 日志）';
    pre.scrollTop = pre.scrollHeight;
  }

  function attachButton(el, opts) {
    if (!el) return;
    el.addEventListener('click', function () { openPanel(opts); });
  }

  function setLevel(level) {
    if (LEVEL_ORDER.indexOf(level) < 0) return false;
    applyLevel(level);
    try { localStorage.setItem('sdv.diaglog.level', level); } catch (_) {}
    nativeConsole.info('[diaglog] 记录级别已切换为：' + level +
      (level === 'error' ? '（仅 ERROR）' : '（含 ' + LEVEL_ORDER.slice(recordFromIndex).join('/') + '）'));
    return true;
  }

  // ---------- 启动 ----------
  installConsoleHooks();
  load();
  nativeConsole.info('[diaglog] 已初始化，仅记录 ERROR 级别（?diaglevel=debug 可开全量）');

  if (typeof window !== 'undefined') {
    window.addEventListener('error', function (e) {
      push('error', 'window.error', [(e && e.message) || String(e), e && e.filename, e && e.lineno]);
    });
    window.addEventListener('unhandledrejection', function (e) {
      const r = e && e.reason;
      push('error', 'promise', [r && r.message ? r.message : String(r)]);
    });
  }

  SDV.diaglog = {
    log: function () { push('log', '', Array.prototype.slice.call(arguments)); },
    info: function () { push('info', '', Array.prototype.slice.call(arguments)); },
    warn: function () { push('warn', '', Array.prototype.slice.call(arguments)); },
    err: function () { push('error', '', Array.prototype.slice.call(arguments)); },
    tagged: function (tag, level, args) { push(level, tag, args); },
    getLines: getLines,
    getText: getText,
    copy: copy,
    download: download,
    clear: clear,
    setLevel: setLevel,
    attachButton: attachButton,
    openPanel: openPanel,
    updatePanel: updatePanel,
    get size() { return lines.length; },
  };
})(window.SDV);
