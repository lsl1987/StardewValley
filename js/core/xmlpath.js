/* xmlpath.js — 路径 DSL 解析器 + 节点工厂
 * 路径语法（详细设计 §4.1）：
 *   A.B.C            逐级子元素（首个段为根元素名）
 *   [n]              第 n 个子元素（0 基）
 *   [@child=val]     子元素文本等于 val 的元素（用于 locations[@name=Farm]）
 *   {Key}            字典取值（<item><key>…</key><value>…</value>）
 *   {Vector2(x,y)}   Vector2 键字典
 */
(function (root) {
  const SDV = (root.SDV = root.SDV || {});
  const NS = SDV.NS;

  function child(el, tag) {
    if (!el || !el.children) return null;
    for (const c of el.children) if (c.tagName === tag) return c;
    return null;
  }
  function childText(el, tag) {
    const c = child(el, tag);
    return c ? (c.textContent || '').trim() : null;
  }

  // ---- 路径解析 ----
  function step(ctx, el, tok) {
    if (el == null) return null;
    // 索引 [n]
    let m = tok.match(/^\[(\d+)\]$/);
    if (m) {
      const idx = +m[1];
      let i = 0;
      for (const c of el.children) {
        if (i === idx) return c;
        i++;
      }
      return null;
    }
    // 谓词 [@child=val]
    m = tok.match(/^\[@([\w]+)=(.+)\]$/);
    if (m) {
      const k = m[1], v = m[2];
      for (const c of el.children) {
        if (childText(c, k) === v) return c;
      }
      return null;
    }
    // 字典键 {Key} 或 {Vector2(x,y)}
    m = tok.match(/^\{(.+)\}$/);
    if (m) {
      const inner = m[1];
      const vm = inner.match(/^Vector2\((\-?\d+),\s*(\-?\d+)\)$/);
      for (const item of el.children) {
        if (item.tagName !== 'item') continue;
        const keyEl = child(item, 'key');
        if (!keyEl) continue;
        const v2 = child(keyEl, 'Vector2');
        if (vm) {
          if (v2 && childText(v2, 'X') === vm[1] && childText(v2, 'Y') === vm[2]) {
            return child(item, 'value');
          }
        } else if ((keyEl.textContent || '').trim() === inner) {
          return child(item, 'value');
        }
      }
      return null;
    }
    // 普通子元素
    return child(el, tok);
  }

  function resolve(ctx, path) {
    const parts = path.split('.');
    let el = ctx.root;
    parts.forEach((tok, i) => {
      if (el == null) return;
      if (i === 0 && tok === ctx.root.tagName) return; // 首段为根元素名，跳过
      el = step(ctx, el, tok);
    });
    return el;
  }

  function getText(ctx, path, def = '') {
    const el = resolve(ctx, path);
    return el ? (el.textContent || '').trim() : def;
  }

  function listKeys(ctx, dictPath) {
    const el = resolve(ctx, dictPath);
    if (!el) return [];
    const keys = [];
    for (const item of el.children) {
      if (item.tagName !== 'item') continue;
      const keyEl = child(item, 'key');
      if (keyEl) keys.push((keyEl.textContent || '').trim());
    }
    return keys;
  }

  function listChildren(ctx, path) {
    const el = resolve(ctx, path);
    if (!el) return [];
    return Array.from(el.children).map((c) => (c.textContent || '').trim());
  }

  // ---- 命令构造（运行时引用 SDV.Command，避免加载顺序依赖）----
  function setCommand(ctx, path, value) {
    const node = resolve(ctx, path);
    if (!node) return null;
    return new SDV.Command.Text(node, String(value));
  }
  function setElCommand(ctx, path, xml) {
    const node = resolve(ctx, path);
    if (!node) return null;
    return new SDV.Command.ReplaceXML(node, xml);
  }
  function addDictCommand(ctx, dictPath, keyXml, valueXml) {
    const el = resolve(ctx, dictPath);
    if (!el) return null;
    const item = SDV.F.dictItem(keyXml, valueXml);
    return new SDV.Command.AppendNode(el, item);
  }
  function removeDictCommand(ctx, dictPath, key) {
    const el = resolve(ctx, dictPath);
    if (!el) return null;
    for (const item of el.children) {
      if (item.tagName !== 'item') continue;
      const keyEl = child(item, 'key');
      if (keyEl && (keyEl.textContent || '').trim() === key) {
        return new SDV.Command.RemoveNode(el, item);
      }
    }
    return null;
  }
  function appendCommand(ctx, listPath, tag, textOrXml) {
    const el = resolve(ctx, listPath);
    if (!el) return null;
    const node = typeof textOrXml === 'string' && !textOrXml.startsWith('<')
      ? SDV.F.el(ctx.doc, tag, textOrXml)
      : SDV.F.fromXml(ctx.doc, tag, textOrXml);
    return new SDV.Command.AppendNode(el, node);
  }
  function removeIndexCommand(ctx, listPath, index) {
    const el = resolve(ctx, listPath);
    if (!el) return null;
    let i = 0;
    for (const c of el.children) {
      if (i === index) return new SDV.Command.RemoveNode(el, c);
      i++;
    }
    return null;
  }
  function insertAfterCommand(ctx, path, tag, xml) {
    const node = resolve(ctx, path);
    if (!node) return null;
    const newNode = SDV.F.fromXml(ctx.doc, tag, xml);
    return new SDV.Command.InsertAfter(node, newNode);
  }

  // ---- 节点工厂 ----
  const F = {
    el(doc, tag, text) {
      const e = doc.createElement(tag);
      if (text != null && text !== '') e.textContent = text;
      return e;
    },
    fromXml(doc, tag, xml) {
      const e = doc.createElement(tag);
      // 用 DOMParser 精确解析片段。
      // 关键修复：星露谷片段大量使用 xsi:type / xsi:nil（如 <Item xsi:type="Object">、
      // <Object xsi:type="Furniture">、<TerrainFeature xsi:type="Grass">），若包裹层不声明
      // xsi 命名空间，DOMParser 会以「unbound namespace prefix」报错。故在临时根上声明
      // xsi / xsd，使片段内的前缀可正确绑定；包裹层随后被丢弃，仅其子节点被迁回真实文档。
      const frag = new DOMParser().parseFromString(
        `<__root__ xmlns:xsi="${NS.XSI}" xmlns:xsd="${NS.XSD}">${xml}</__root__>`,
        'application/xml').documentElement;
      while (frag.firstChild) e.appendChild(frag.firstChild);
      return e;
    },
    dictItem(keyXml, valueXml) {
      // keyXml/valueXml 为内部 XML 字符串
      const doc = (SDV.__lastDoc || document);
      const item = doc.createElement('item');
      const k = F.fromXml(doc, 'key', keyXml);
      const v = F.fromXml(doc, 'value', valueXml);
      item.appendChild(k); item.appendChild(v);
      return item;
    },
    vector2(doc, x, y) {
      const v = doc.createElement('Vector2');
      v.appendChild(F.el(doc, 'X', String(x)));
      v.appendChild(F.el(doc, 'Y', String(y)));
      return v;
    },
    typed(doc, tag, xsiType, children) {
      const e = doc.createElement(tag);
      e.setAttributeNS(NS.XSI, 'xsi:type', xsiType);
      (children || []).forEach((c) => e.appendChild(c));
      return e;
    },
    nil(doc, tag) {
      const e = doc.createElement(tag);
      e.setAttributeNS(NS.XSI, 'xsi:nil', 'true');
      return e;
    },
    color(doc, r, g, b, a = 255) {
      const c = doc.createElement('Color');
      ['B', 'G', 'R', 'A'].forEach((ch, idx) => {
        const val = [b, g, r, a][idx];
        c.appendChild(F.el(doc, ch, String(val)));
      });
      c.appendChild(F.el(doc, 'PackedValue', String(SDV.U.packColor(r, g, b, a))));
      return c;
    },
  };

  SDV.P = {
    child, childText, resolve, getText, listKeys, listChildren,
    setCommand, setElCommand, addDictCommand, removeDictCommand,
    appendCommand, removeIndexCommand, insertAfterCommand,
  };
  SDV.F = F;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
