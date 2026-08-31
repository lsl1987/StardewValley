/* core/schema.js — 字段元数据注册（详细设计 §6.1） */
(function (root) {
  const SDV = (root.SDV = root.SDV || {});
  SDV.schema = {
    _reg: {},
    register(ns, fields) { this._reg[ns] = fields; },
    get(ns) { return this._reg[ns] || []; },
    all() { return this._reg; },
  };
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
