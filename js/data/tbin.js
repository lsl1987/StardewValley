/* xTile tBIN reader.  Stardew maps are XNB-wrapped tBIN10 files. */
(function (root) {
  const SDV = (root.SDV = root.SDV || {});
  const MAGIC = 'tBIN10';

  class Reader {
    constructor(buffer) { this.dv = new DataView(buffer); this.u8 = new Uint8Array(buffer); this.p = 0; this.dec = new TextDecoder('utf-8'); }
    need(n) { if (this.p + n > this.u8.length) throw new Error('tBIN truncated at byte ' + this.p); }
    byte() { this.need(1); return this.u8[this.p++]; }
    bool() { return this.byte() !== 0; }
    i32() { this.need(4); const n = this.dv.getInt32(this.p, true); this.p += 4; return n; }
    f32() { this.need(4); const n = this.dv.getFloat32(this.p, true); this.p += 4; return n; }
    str() { const n = this.i32(); if (n < 0 || n > this.u8.length - this.p) throw new Error('invalid tBIN string length ' + n); const s = this.dec.decode(this.u8.subarray(this.p, this.p + n)); this.p += n; return s; }
    size() { return { w: this.i32(), h: this.i32() }; }
    props() {
      const n = this.i32(), out = {};
      if (n < 0 || n > 100000) throw new Error('invalid tBIN property count ' + n);
      for (let i = 0; i < n; i++) {
        const key = this.str(), type = this.byte();
        out[key] = type === 0 ? this.bool() : type === 1 ? this.i32() : type === 2 ? this.f32() : type === 3 ? this.str() : null;
      }
      return out;
    }
  }
  function tile(r, sheets) {
    const index = r.i32(), blend = r.byte(), properties = r.props();
    return { sheet: sheets._current || null, index, blend, properties };
  }
  function animated(r, sheets) {
    const interval = r.i32(), count = r.i32(), frames = [];
    for (let i = 0; i < count;) {
      const tag = String.fromCharCode(r.byte());
      if (tag === 'T') sheets._current = sheets[r.str()] || null;
      else if (tag === 'S') { frames.push(tile(r, sheets)); i++; }
      else throw new Error('invalid animated tBIN tag ' + tag);
    }
    return { sheet: frames[0] && frames[0].sheet, index: frames[0] && frames[0].index, animated: true, interval, frames, properties: r.props() };
  }
  function parse(buffer) {
    const r = new Reader(buffer instanceof ArrayBuffer ? buffer : buffer.buffer);
    const magic = new TextDecoder().decode(r.u8.subarray(0, MAGIC.length)); r.p += MAGIC.length;
    if (magic !== MAGIC) throw new Error('not a tBIN10 map');
    const map = { id: r.str(), description: r.str(), properties: r.props(), sheets: [], layers: [], width: 0, height: 0 };
    const byId = {};
    const sheetCount = r.i32();
    for (let i = 0; i < sheetCount; i++) {
      const s = { id: r.str(), description: r.str(), imageSource: r.str(), sheetSize: r.size(), tileSize: r.size(), margin: r.size(), spacing: r.size(), properties: r.props() };
      map.sheets.push(s); byId[s.id] = s;
    }
    const layerCount = r.i32();
    for (let li = 0; li < layerCount; li++) {
      const layer = { id: r.str(), visible: r.bool(), description: r.str(), size: r.size(), tileSize: r.size(), properties: r.props(), tiles: [] };
      layer.tiles = Array.from({ length: layer.size.h }, () => Array(layer.size.w).fill(null));
      let current = null;
      for (let y = 0; y < layer.size.h; y++) for (let x = 0; x < layer.size.w;) {
        const tag = String.fromCharCode(r.byte());
        if (tag === 'T') current = byId[r.str()] || null;
        else if (tag === 'N') x += r.i32();
        else if (tag === 'S') { byId._current = current; layer.tiles[y][x++] = tile(r, byId); }
        else if (tag === 'A') { byId._current = current; layer.tiles[y][x++] = animated(r, byId); }
        else throw new Error('invalid tBIN layer tag ' + tag + ' at ' + x + ',' + y);
      }
      map.layers.push(layer); map.width = Math.max(map.width, layer.size.w); map.height = Math.max(map.height, layer.size.h);
    }
    return map;
  }
  SDV.tbin = { parse };
})(typeof window !== 'undefined' ? window : globalThis);
