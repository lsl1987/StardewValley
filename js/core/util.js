/* util.js — 全局常量、EventBus、通用助手
 * 非 ESM，挂载到 window.SDV。Node 测试时通过 global.window.SDV 访问。
 */
(function (root) {
  const SDV = (root.SDV = root.SDV || {});

  // ---- 全局常量（与详细设计 §1.3 一致）----
  const NS = {
    XSI: 'http://www.w3.org/2001/XMLSchema-instance',
    XSD: 'http://www.w3.org/2001/XMLSchema',
    XMLNS: 'http://www.w3.org/2000/xmlns/',
  };
  const TILE = 64;                 // 一格 = 64 px（boundingBox 换算基准）
  const FARM_W = 80, FARM_H = 65; // 标准农场尺寸
  const MONEY_MAX = 2147483647;    // int32 上限
  const STAMINA_MAX = 814;         // 270 + 16×34（星之果实全收集）
  const STACK_MAX = 999;
  const UNDO_DEPTH = 200;
  const HEART = 250;               // 每 250 点 = 1 心

  // ---- EventBus ----
  function EventBus() {
    this._map = new Map();
  }
  EventBus.prototype.on = function (type, fn) {
    if (!this._map.has(type)) this._map.set(type, new Set());
    this._map.get(type).add(fn);
    return () => this.off(type, fn);
  };
  EventBus.prototype.off = function (type, fn) {
    this._map.get(type) && this._map.get(type).delete(fn);
  };
  EventBus.prototype.emit = function (type, payload) {
    this._map.get(type) && this._map.get(type).forEach((fn) => {
      try { fn(payload); } catch (e) { console.error('[EventBus]', type, e); }
    });
  };

  // ---- 通用助手 ----
  const U = {
    // 三态布尔读取：空串/null → null（未设置）
    readTriBool(el) {
      if (!el) return null;
      const t = (el.textContent || '').trim();
      if (t === '') return null;
      return t === 'true';
    },
    // 安全数值
    num(v, def = 0) {
      const n = Number(v);
      return Number.isFinite(n) ? n : def;
    },
    // 颜色 PackedValue = (A<<24)|(B<<16)|(G<<8)|R（uint32）
    packColor(r, g, b, a) {
      return ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
    },
    // 字节比较：返回差异偏移或 -1（无差异）
    diffOffset(a, b) {
      const len = Math.min(a.length, b.length);
      for (let i = 0; i < len; i++) if (a[i] !== b[i]) return i;
      return a.length === b.length ? -1 : len;
    },
    fmtBytes(n) {
      if (n < 1024) return n + ' B';
      if (n < 1048576) return (n / 1024).toFixed(1) + ' KB';
      return (n / 1048576).toFixed(2) + ' MB';
    },
  };

  SDV.NS = NS;
  SDV.TILE = TILE; SDV.FARM_W = FARM_W; SDV.FARM_H = FARM_H;
  SDV.MONEY_MAX = MONEY_MAX; SDV.STAMINA_MAX = STAMINA_MAX;
  SDV.STACK_MAX = STACK_MAX; SDV.UNDO_DEPTH = UNDO_DEPTH; SDV.HEART = HEART;
  SDV.EventBus = EventBus;
  SDV.U = U;
  SDV.bus = new EventBus();
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
