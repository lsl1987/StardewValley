/*
 * sdv_data_reader.js — 为 SDV 1.6 自定义 Data XNB 注册最小反射读取器。
 *
 * 背景：xnb.js 自带标准 XNA 类型（String/Int32/List/Dictionary/Texture2D 等），
 * 但 1.6 的 Data/*.xnb 使用 C# 自定义类（BigCraftableData / ObjectData / CropData），
 * 其字段顺序来自 .NET 反射元数据、不在 XNB 里，所以需要手动登记字段顺序。
 *
 * 本文件目前完整支持：
 *   - Data/BigCraftables.xnb  → StardewValley.GameData.BigCraftables.BigCraftableData
 *     字段顺序（实测 1.6.15）：Id, DisplayName, Description, Price, Fragility,
 *     CanBePlacedOutdoors, CanBePlacedIndoors, IsLamp, Texture(可空), SpriteIndex,
 *     ContextTags(可空 List<string>), CustomFields(可空 Dictionary<string,string>)。
 *
 * ObjectData 还引用 ObjectBuffData / BuffAttributesData 等多层嵌套自定义类型，需要
 * 完整登记其字段顺序才能正确消费字节；为避免“读错偏移导致整张字典错位”，暂不注册。
 */
(function (root) {
  'use strict';
  const SDV = (root.SDV = root.SDV || {});
  const XNB = (typeof root.XNB !== 'undefined') ? root.XNB
             : (typeof root.xnb !== 'undefined') ? root.xnb : null;
  if (!XNB || !XNB.addReaders || !XNB.Readers) return;

  const BaseReader = XNB.Readers.BaseReader;

  class BigCraftableDataReader extends BaseReader {
    static isTypeOf(type) { return type === 'StardewValley.GameData.BigCraftables.BigCraftableData'; }
    static type() { return 'BigCraftableData'; }

    read(buffer, resolver) {
      const str = () => resolver.read(buffer);
      const int = () => buffer.readInt32();
      const bool = () => Boolean(buffer.readInt());
      const nullableStr = () => { if (!buffer.readInt()) return null; return str(); };
      const nullableList = () => {
        if (!buffer.readInt()) return null;
        const n = buffer.readUInt32(), out = [];
        for (let i = 0; i < n; i++) out.push(str());
        return out;
      };
      const nullableDict = () => {
        if (!buffer.readInt()) return null;
        const n = buffer.readUInt32(), out = {};
        for (let i = 0; i < n; i++) { const k = str(), v = str(); out[k] = v; }
        return out;
      };
      return {
        Id: str(),
        DisplayName: str(),
        Description: str(),
        Price: int(),
        Fragility: int(),
        CanBePlacedOutdoors: bool(),
        CanBePlacedIndoors: bool(),
        IsLamp: bool(),
        Texture: nullableStr(),
        SpriteIndex: int(),
        ContextTags: nullableList(),
        CustomFields: nullableDict(),
      };
    }

    isValueType() { return false; }
  }

  XNB.addReaders({ BigCraftableDataReader });

  // 解一个 Data/*.xnb 文件为字典对象。file 需要 { name, arrayBuffer() }（File/Blob 形态）。
  async function readData(file) {
    const res = await XNB.unpackToContent(file);
    if (res && res.content && typeof res.content.text === 'function') {
      return JSON.parse(await res.content.text());
    }
    return res && res.content ? res.content : null;
  }

  SDV.sdvData = {
    readData,
    supports(type) { return type === 'StardewValley.GameData.BigCraftables.BigCraftableData'; },
  };
})(typeof window !== 'undefined' ? window : globalThis);
