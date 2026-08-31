/* patch.js — 事务引擎（Command） + 撤销/重做 + 改动清单
 * 所有写操作封装为 Command，天然支持 undo/redo 与改动清单（详细设计 §2.4 / §5）。
 */
(function (root) {
  const SDV = (root.SDV = root.SDV || {});

  function parseInner(doc, xml) {
    const frag = new DOMParser().parseFromString(
      `<__r__>${xml}</__r__>`, 'application/xml').documentElement;
    const nodes = [];
    while (frag.firstChild) nodes.push(frag.firstChild);
    return nodes;
  }

  class Text {
    constructor(node, value) { this.node = node; this.value = value; this._old = null; }
    do() { this._old = this.node.textContent; this.node.textContent = this.value; this.changes = [{ label: this.node.tagName, oldValue: this._old, newValue: this.value }]; }
    undo() { this.node.textContent = this._old; }
  }

  class ReplaceXML {
    constructor(node, xml) { this.node = node; this.xml = xml; this._old = null; }
    do(ctx) {
      this._old = Array.from(this.node.childNodes).map((n) => n.cloneNode(true));
      while (this.node.firstChild) this.node.removeChild(this.node.firstChild);
      parseInner(ctx.doc, this.xml).forEach((n) => this.node.appendChild(n));
      this.changes = [{ label: this.node.tagName + ' (内容替换)', oldValue: '…', newValue: '…' }];
    }
    undo() {
      while (this.node.firstChild) this.node.removeChild(this.node.firstChild);
      this._old.forEach((n) => this.node.appendChild(n));
    }
  }

  class AppendNode {
    constructor(parent, node) { this.parent = parent; this.node = node; }
    do() { this.parent.appendChild(this.node); this.changes = [{ label: this.parent.tagName + ' (+1)', oldValue: '—', newValue: '—' }]; }
    undo() { if (this.node.parentNode) this.node.parentNode.removeChild(this.node); }
  }

  class RemoveNode {
    constructor(parent, node) { this.parent = parent; this.node = node; this._next = null; }
    do() { this._next = this.node.nextSibling; this.parent.removeChild(this.node); this.changes = [{ label: this.parent.tagName + ' (-1)', oldValue: '—', newValue: '—' }]; }
    undo() { this.parent.insertBefore(this.node, this._next); }
  }

  class InsertAfter {
    constructor(refNode, newNode) { this.ref = refNode; this.node = newNode; }
    do() { this.ref.parentNode.insertBefore(this.node, this.ref.nextSibling); this.changes = [{ label: (this.ref.parentNode ? this.ref.parentNode.tagName : 'node') + ' (插入)', oldValue: '—', newValue: '—' }]; }
    undo() { if (this.node.parentNode) this.node.parentNode.removeChild(this.node); }
  }

  class Composite {
    constructor(label, cmds) { this.label = label; this.cmds = cmds || []; this.changes = []; }
    do(ctx) {
      this.changes = [];
      this.cmds.forEach((c) => { c.do(ctx); if (c.changes) for (const ch of c.changes) this.changes.push(ch); });
    }
    undo(ctx) { for (let i = this.cmds.length - 1; i >= 0; i--) this.cmds[i].undo(ctx); }
    add(c) { this.cmds.push(c); }
  }

  SDV.Command = { Text, ReplaceXML, AppendNode, RemoveNode, InsertAfter, Composite };

  class PatchEngine {
    constructor(ctx) {
      this.ctx = ctx;
      this.undoStack = [];
      this.redoStack = [];
      this._changes = new Map();  // path -> {label,oldValue,newValue}
      this._order = [];           // path 顺序
      this._batch = null;
    }
    execute(cmd) {
      cmd.do(this.ctx);
      const changes = cmd.changes || [];
      changes.forEach((c) => this._record(c));
      if (this._batch) { this._batch.add(cmd); }
      else {
        this.undoStack.push(cmd);
        if (this.undoStack.length > SDV.UNDO_DEPTH) this.undoStack.shift();
        this.redoStack.length = 0;
        this.ctx.isDirty = true;
        SDV.bus.emit('changed', cmd);
      }
      return cmd;
    }
    _record(c) {
      const path = c.label;
      if (!this._changes.has(path)) { this._changes.set(path, { label: c.label, oldValue: c.oldValue, newValue: c.newValue }); this._order.push(path); }
      else { this._changes.get(path).newValue = c.newValue; }
    }
    undo() {
      const cmd = this.undoStack.pop();
      if (!cmd) return;
      cmd.undo(this.ctx);
      (cmd.changes || []).forEach((c) => {
        const rec = this._changes.get(c.label);
        if (rec) { rec.newValue = c.oldValue; if (rec.newValue === rec.oldValue) { this._changes.delete(c.label); this._order = this._order.filter((p) => p !== c.label); } }
      });
      this.redoStack.push(cmd);
      this.ctx.isDirty = true;
      SDV.bus.emit('changed', cmd);
    }
    redo() {
      const cmd = this.redoStack.pop();
      if (!cmd) return;
      cmd.do(this.ctx);
      (cmd.changes || []).forEach((c) => this._record(c));
      this.undoStack.push(cmd);
      this.ctx.isDirty = true;
      SDV.bus.emit('changed', cmd);
    }
    beginBatch(label) { this._batch = new Composite(label); }
    endBatch() { if (this._batch) { this.undoStack.push(this._batch); if (this.undoStack.length > SDV.UNDO_DEPTH) this.undoStack.shift(); this.redoStack.length = 0; this.ctx.isDirty = true; SDV.bus.emit('changed', this._batch); this._batch = null; } }
    get changes() { return this._order.map((p) => this._changes.get(p)); }
    clear() { this.undoStack.length = 0; this.redoStack.length = 0; this._changes.clear(); this._order.length = 0; }
  }

  SDV.PatchEngine = PatchEngine;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
