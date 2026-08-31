/* data/enums.js — 枚举常量（详细设计 §12.1） */
(function (root) {
  const SDV = (root.SDV = root.SDV || {});
  SDV.enums = {
    SEASONS: [
      { v: 'spring', zh: '春' }, { v: 'summer', zh: '夏' },
      { v: 'fall', zh: '秋' }, { v: 'winter', zh: '冬' },
    ],
    WEATHER: [
      { v: 'Sun', zh: '晴' }, { v: 'Rain', zh: '雨' }, { v: 'Storm', zh: '暴风雨' },
      { v: 'Snow', zh: '雪' }, { v: 'Festival', zh: '节日' }, { v: 'GreenRain', zh: '绿雨' },
      { v: 'Wedding', zh: '婚礼' },
    ],
    QUALITY: [
      { v: 0, zh: '普通' }, { v: 1, zh: '银' }, { v: 2, zh: '金' }, { v: 4, zh: '铱' },
    ],
    CATEGORY: [
      { v: -4, zh: '鱼' }, { v: -7, zh: '烹饪' }, { v: -8, zh: '合成' },
      { v: -15, zh: '食材' }, { v: -74, zh: '种子' }, { v: -80, zh: '矿物' },
      { v: -99, zh: '工具' }, { v: -95, zh: '家具' },
    ],
    // 技能（顺序与游戏内部一致：0 耕种 / 1 钓鱼 / 2 采集 / 3 采矿 / 4 战斗）
    SKILLS: [
      { id: 0, zh: '耕种', en: 'Farming' },
      { id: 1, zh: '钓鱼', en: 'Fishing' },
      { id: 2, zh: '采集', en: 'Foraging' },
      { id: 3, zh: '采矿', en: 'Mining' },
      { id: 4, zh: '战斗', en: 'Combat' },
    ],
    // 职业内部 ID（源自 Stardew Valley Wiki「存档」页与 Modding:Console commands）
    // tier: 5 = 5 级职业；10 = 10 级职业；parent = 前置 5 级职业 ID（分支关系）
    PROFESSIONS: [
      { id: 0, skill: 0, tier: 5, name: '牧场主', en: 'Rancher' },
      { id: 1, skill: 0, tier: 5, name: '耕作者', en: 'Tiller' },
      { id: 2, skill: 0, tier: 10, name: '鸡舍主', en: 'Coopmaster', parent: 0 },
      { id: 3, skill: 0, tier: 10, name: '牧羊人', en: 'Shepherd', parent: 0 },
      { id: 4, skill: 0, tier: 10, name: '工匠', en: 'Artisan', parent: 1 },
      { id: 5, skill: 0, tier: 10, name: '农学家', en: 'Agriculturist', parent: 1 },
      { id: 6, skill: 1, tier: 5, name: '渔夫', en: 'Fisher' },
      { id: 7, skill: 1, tier: 5, name: '捕蟹人', en: 'Trapper' },
      { id: 8, skill: 1, tier: 10, name: '垂钓者', en: 'Angler', parent: 6 },
      { id: 9, skill: 1, tier: 10, name: '海盗', en: 'Pirate', parent: 6 },
      { id: 10, skill: 1, tier: 10, name: '水手', en: 'Mariner', parent: 7 },
      { id: 11, skill: 1, tier: 10, name: '诱饵大师', en: 'Luremaster', parent: 7 },
      { id: 12, skill: 2, tier: 5, name: '护林员', en: 'Forester' },
      { id: 13, skill: 2, tier: 5, name: '采集者', en: 'Gatherer' },
      { id: 14, skill: 2, tier: 10, name: '伐木工', en: 'Lumberjack', parent: 12 },
      { id: 15, skill: 2, tier: 10, name: '采汁工', en: 'Tapper', parent: 12 },
      { id: 16, skill: 2, tier: 10, name: '植物学家', en: 'Botanist', parent: 13 },
      { id: 17, skill: 2, tier: 10, name: '追踪者', en: 'Tracker', parent: 13 },
      { id: 18, skill: 3, tier: 5, name: '矿工', en: 'Miner' },
      { id: 19, skill: 3, tier: 5, name: '地质学家', en: 'Geologist' },
      { id: 20, skill: 3, tier: 10, name: '铁匠', en: 'Blacksmith', parent: 18 },
      { id: 21, skill: 3, tier: 10, name: '探矿者', en: 'Prospector', parent: 18 },
      { id: 22, skill: 3, tier: 10, name: '挖掘者', en: 'Excavator', parent: 19 },
      { id: 23, skill: 3, tier: 10, name: '宝石学家', en: 'Gemologist', parent: 19 },
      { id: 24, skill: 4, tier: 5, name: '战士', en: 'Fighter' },
      { id: 25, skill: 4, tier: 5, name: '侦察兵', en: 'Scout' },
      { id: 26, skill: 4, tier: 10, name: '蛮兵', en: 'Brute', parent: 24 },
      { id: 27, skill: 4, tier: 10, name: '防御者', en: 'Defender', parent: 24 },
      { id: 28, skill: 4, tier: 10, name: '特技演员', en: 'Acrobat', parent: 25 },
      { id: 29, skill: 4, tier: 10, name: '亡命徒', en: 'Desperado', parent: 25 },
    ],
    BUILDING_TYPES: ['Farmhouse', 'Greenhouse', 'Shipping Bin', 'Pet Bowl', 'Coop', 'Deluxe Coop',
      'Barn', 'Deluxe Barn', 'Silo', 'Shed', 'Slime Hatch', 'Stable', 'Mill', 'Well', 'Fish Pond',
      'Cabin', 'Junimo Hut'],
    TREE_TYPES: { 1: '橡树', 2: '枫树', 3: '松树', 4: '桃花心木', 5: '蘑菇树', 6: '棕榈树' },
    FLOOR_IDS: { 0: '木地板', 1: '石头路径', 2: '杂草路径', 3: '水晶地面', 4: '稻草地砖', 5: '踏脚石', 6: '地砖', 7: '红砖', 8: '裂石', 9: '鹅卵石', 10: '棋盘', 11: '地毯', 12: '亮纹木', 13: '踏板' },
  };
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
