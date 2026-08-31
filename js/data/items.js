/* data/items.js — 物品词典 v2（M6 物品速查手册 + 农场/室内 ItemPicker 共用索引）
 *
 * 【v2 重写说明】v1 的 102 条数据中存在大面积 ID 错误（例如把 2 当铜矿石、68 当石头、
 * 424 当小麦、386 当晶球），会导致手册查错、放置物品放错。本版以下述实证锚点重新校准：
 *   - 存档实证：Farm.terrainFeatures 里的 HoeDirt.crop 为 seedIndex=482 → indexOfHarvest=260，
 *     即「辣椒种子 482 → 辣椒 260」，据此校准 472~494 种子段与对应作物段的配对关系。
 *   - 种子↔作物配对链（473→188 青豆、474→190 花椰菜、…、494→284 甜菜）逐条对齐；
 *     防风草是唯一断链项（472 → 24），已单列。
 *
 * 字段：{ id, zh, en, category, type, price, stackMax, edibility?, description?, qid }
 *   id   —— 非限定 ID（存档 <itemId> 用的就是这个）
 *   qid  —— 1.6 限定 ID，如 (O)390 / (BC)13 / (R)527 / (B)514 / (W)4 / (T)Axe
 *   type —— Object / BigCraftable / Ring / Boots / Weapon / Tool / Furniture
 *
 * 索引 SDV.itemIndex 的键：
 *   - Object：数字 ID（'390'）与限定 ID（'(O)390'）双键
 *   - 其它类型：限定 ID（'(BC)13'）；数字键仅在未被 Object 占用时补登，避免命名空间串味
 *
 * 完整百科（含全部家具/武器/帽子等）仍可通过「导入游戏目录」扩充：见 js/data/import.js。
 * 注意正版 Content/Data 下是 .xnb，需先解包成 json，导入面板会给出指引。
 */
(function (root) {
  const SDV = (root.SDV = root.SDV || {});

  const PREFIX = {
    Object: '(O)', BigCraftable: '(BC)', Furniture: '(F)',
    Weapon: '(W)', Boots: '(B)', Hat: '(H)', Ring: '(R)', Tool: '(T)',
  };

  const items = [];
  /** rows: [id, zh, en, price, edibility?, description?] */
  function grp(category, type, rows) {
    for (const r of rows) {
      items.push({
        id: String(r[0]),
        zh: r[1],
        en: r[2],
        category,
        type,
        price: r[3] == null ? 0 : r[3],
        stackMax: type === 'Object' ? 999 : 1,
        edibility: r[4] == null ? undefined : r[4],
        description: r[5] || '',
        qid: (PREFIX[type] || '') + r[0],
      });
    }
  }

  // ───────────────────────── 矿石 · 冶炼 ─────────────────────────
  grp('矿石冶炼', 'Object', [
    [378, '铜矿石', 'Copper Ore', 5],
    [380, '铁矿石', 'Iron Ore', 10],
    [382, '煤', 'Coal', 15],
    [384, '金矿石', 'Gold Ore', 25],
    [386, '铱矿石', 'Iridium Ore', 100],
    [909, '放射性矿石', 'Radioactive Ore', 300],
    [334, '铜锭', 'Copper Bar', 60],
    [335, '铁锭', 'Iron Bar', 120],
    [336, '金锭', 'Gold Bar', 250],
    [337, '铱锭', 'Iridium Bar', 1000],
    [338, '精炼石英', 'Refined Quartz', 50],
    [910, '放射性锭', 'Radioactive Bar', 3000],
  ]);

  // ───────────────────────── 宝石 · 晶球 ─────────────────────────
  grp('宝石晶球', 'Object', [
    [60, '绿宝石', 'Emerald', 250],
    [62, '海蓝宝石', 'Aquamarine', 180],
    [64, '红宝石', 'Ruby', 250],
    [66, '紫水晶', 'Amethyst', 100],
    [68, '黄玉', 'Topaz', 80],
    [70, '翡翠', 'Jade', 200],
    [72, '钻石', 'Diamond', 750],
    [74, '五彩碎片', 'Prismatic Shard', 2000, null, '最珍稀的矿物，用于制作银河之剑'],
    [80, '石英', 'Quartz', 25],
    [82, '火石英', 'Fire Quartz', 100],
    [84, '冰泪', 'Frozen Tear', 75],
    [86, '地晶', 'Earth Crystal', 50],
    [535, '晶球', 'Geode', 50],
    [536, '冰冻晶球', 'Frozen Geode', 100],
    [537, '岩浆晶球', 'Magma Geode', 150],
    [749, '万象晶球', 'Omni Geode', 0],
    [275, '远古宝箱', 'Artifact Trove', 0],
    [791, '金椰子', 'Golden Coconut', 0],
  ]);

  // ───────────────────────── 基础资源 ─────────────────────────
  grp('基础资源', 'Object', [
    [390, '石头', 'Stone', 2],
    [388, '木头', 'Wood', 2],
    [709, '硬木', 'Hardwood', 15],
    [92, '树液', 'Sap', 2],
    [330, '黏土', 'Clay', 20],
    [771, '纤维', 'Fiber', 1],
    [766, '史莱姆', 'Slime', 5],
    [767, '蝙蝠翅膀', 'Bat Wing', 15],
    [768, '太阳精华', 'Solar Essence', 40],
    [769, '虚空精华', 'Void Essence', 50],
    [684, '虫肉', 'Bug Meat', 8],
    [787, '电池组', 'Battery Pack', 500],
    [814, '鱿鱼墨', 'Squid Ink', 110],
    [382, '煤', 'Coal', 15],
  ]);

  // ───────────────────────── 觅食（野生采集） ─────────────────────────
  grp('觅食', 'Object', [
    [16, '野山葵', 'Wild Horseradish', 50, 10],
    [18, '水仙花', 'Daffodil', 30, 0],
    [20, '韭葱', 'Leek', 60, 40],
    [22, '蒲公英', 'Dandelion', 40, 25],
    [78, '洞穴胡萝卜', 'Cave Carrot', 25, 12],
    [88, '椰子', 'Coconut', 100, 25],
    [90, '仙人掌果', 'Cactus Fruit', 75, 30],
    [257, '羊肚菌', 'Morel', 150, 20],
    [259, '蕨菜', 'Fiddlehead Fern', 90, 25],
    [281, '鸡油菌', 'Chanterelle', 160, 30],
    [283, '冬青', 'Holly', 80, -30],
    [296, '树莓', 'Salmonberry', 5, 25],
    [396, '香果', 'Spice Berry', 80, 25],
    [398, '葡萄', 'Grape', 80, 25],
    [399, '春葱', 'Spring Onion', 8, 13],
    [402, '甜豌豆', 'Sweet Pea', 50, 0],
    [404, '普通蘑菇', 'Common Mushroom', 40, 38],
    [406, '野李子', 'Wild Plum', 80, 25],
    [408, '榛子', 'Hazelnut', 90, 25],
    [410, '黑莓', 'Blackberry', 20, 25],
    [412, '冬根', 'Winter Root', 70, 25],
    [414, '水晶果', 'Crystal Fruit', 150, 25],
    [416, '雪山药', 'Snow Yam', 100, 30],
    [418, '番红花', 'Crocus', 60, 0],
    [420, '红蘑菇', 'Red Mushroom', 75, -50],
    [422, '紫蘑菇', 'Purple Mushroom', 250, 30],
    [430, '松露', 'Truffle', 625, 5, '猪在农场翻出的珍馐'],
    [851, '岩浆帽菇', 'Magma Cap', 400, 5],
    [152, '海草', 'Seaweed', 20, 25],
    [153, '绿藻', 'Green Algae', 15, 8],
    [157, '白藻', 'White Algae', 35, 8],
    [372, '蛤蜊', 'Clam', 50, 10],
    [392, '鹦鹉螺壳', 'Nautilus Shell', 120, 0],
    [393, '珊瑚', 'Coral', 80, 0],
    [394, '彩虹贝', 'Rainbow Shell', 300, 0],
    [397, '海胆', 'Sea Urchin', 160, 30],
    [718, '鸟蛤', 'Cockle', 50, 10],
    [719, '贻贝', 'Mussel', 30, 10],
    [720, '蜗牛', 'Snail', 65, 10],
    [721, '玉黍螺', 'Periwinkle', 20, 10],
    [722, '牡蛎', 'Oyster', 40, 10],
  ]);

  // ───────────────────────── 作物 ─────────────────────────
  grp('作物', 'Object', [
    [24, '防风草', 'Parsnip', 35, 10, '春季 · 4 天成熟'],
    [188, '青豆', 'Green Bean', 40, 25, '春季 · 可多次收获'],
    [190, '花椰菜', 'Cauliflower', 175, 75, '春季 · 12 天'],
    [192, '土豆', 'Potato', 80, 25, '春季 · 6 天'],
    [248, '大蒜', 'Garlic', 60, 20, '春季 · 4 天'],
    [250, '羽衣甘蓝', 'Kale', 110, 50, '春季 · 6 天'],
    [252, '大黄', 'Rhubarb', 220, -1, '春季 · 13 天'],
    [254, '甜瓜', 'Melon', 250, 113, '夏季 · 12 天'],
    [256, '番茄', 'Tomato', 60, 20, '夏季 · 11 天，可多次收获'],
    [258, '蓝莓', 'Blueberry', 50, 25, '夏季 · 13 天，可多次收获'],
    [260, '辣椒', 'Hot Pepper', 40, 13, '夏季 · 5 天，可多次收获'],
    [262, '小麦', 'Wheat', 25, -1, '夏/秋 · 4 天'],
    [264, '红萝卜', 'Radish', 90, 45, '夏季 · 6 天'],
    [266, '红甘蓝', 'Red Cabbage', 260, 40, '夏季 · 9 天'],
    [268, '杨桃', 'Starfruit', 750, 50, '夏季 · 13 天，高价值'],
    [270, '玉米', 'Corn', 50, 20, '夏/秋 · 14 天，可多次收获'],
    [272, '茄子', 'Eggplant', 60, 20, '秋季 · 5 天，可多次收获'],
    [274, '洋蓟', 'Artichoke', 160, 30, '秋季 · 8 天'],
    [276, '南瓜', 'Pumpkin', 320, 30, '秋季 · 13 天'],
    [278, '小白菜', 'Bok Choy', 80, 30, '秋季 · 4 天'],
    [280, '山药', 'Yam', 160, 45, '秋季 · 10 天'],
    [282, '蔓越莓', 'Cranberries', 75, 25, '秋季 · 7 天，可多次收获'],
    [284, '甜菜', 'Beet', 100, 30, '沙漠 · 6 天'],
    [300, '尾穗苋', 'Amaranth', 150, 25, '秋季 · 7 天'],
    [304, '啤酒花', 'Hops', 25, -1, '夏季 · 11 天，可多次收获'],
    [400, '草莓', 'Strawberry', 120, 50, '春季 · 8 天，可多次收获'],
    [417, '甜宝石浆果', 'Sweet Gem Berry', 3000, -1, '稀有种子产出，售价极高'],
    [421, '向日葵', 'Sunflower', 80, 0],
    [433, '咖啡豆', 'Coffee Bean', 15, -1, '既是作物也是种子'],
    [454, '上古水果', 'Ancient Fruit', 550, 25, '上古种子产出，酿酒极赚'],
    [591, '郁金香', 'Tulip', 30, 0],
    [593, '夏季马鞭草', 'Summer Spangle', 90, 0],
    [595, '仙女玫瑰', 'Fairy Rose', 290, 0],
    [597, '蓝爵', 'Blue Jazz', 50, 0],
    [376, '罂粟', 'Poppy', 140, 0],
    [829, '姜', 'Ginger', 60, 5],
    [830, '芋头', 'Taro Root', 100, 25],
    [832, '菠萝', 'Pineapple', 300, 45],
    [815, '茶叶', 'Tea Leaves', 0, -1],
  ]);

  // ───────────────────────── 树果 ─────────────────────────
  grp('树果', 'Object', [
    [613, '苹果', 'Apple', 100, 20],
    [634, '杏', 'Apricot', 59, 18],
    [635, '橙子', 'Orange', 100, 20],
    [636, '桃子', 'Peach', 140, 20],
    [637, '石榴', 'Pomegranate', 140, 20],
    [638, '樱桃', 'Cherry', 80, 18],
    [91, '香蕉', 'Banana', 150, 20],
    [834, '芒果', 'Mango', 130, 20],
  ]);

  // ───────────────────────── 种子 · 树苗 ─────────────────────────
  grp('种子树苗', 'Object', [
    [472, '防风草种子', 'Parsnip Seeds', 20],
    [473, '青豆苗', 'Bean Starter', 60],
    [474, '花椰菜种子', 'Cauliflower Seeds', 80],
    [475, '土豆种子', 'Potato Seeds', 50],
    [476, '大蒜种子', 'Garlic Seeds', 40],
    [477, '羽衣甘蓝种子', 'Kale Seeds', 70],
    [478, '大黄种子', 'Rhubarb Seeds', 100],
    [479, '甜瓜种子', 'Melon Seeds', 80],
    [480, '番茄种子', 'Tomato Seeds', 50],
    [481, '蓝莓种子', 'Blueberry Seeds', 80],
    [482, '辣椒种子', 'Pepper Seeds', 40],
    [483, '小麦种子', 'Wheat Seeds', 10],
    [484, '红萝卜种子', 'Radish Seeds', 40],
    [485, '红甘蓝种子', 'Red Cabbage Seeds', 100],
    [486, '杨桃种子', 'Starfruit Seeds', 400],
    [487, '玉米种子', 'Corn Seeds', 150],
    [488, '茄子种子', 'Eggplant Seeds', 20],
    [489, '洋蓟种子', 'Artichoke Seeds', 30],
    [490, '南瓜种子', 'Pumpkin Seeds', 100],
    [491, '小白菜种子', 'Bok Choy Seeds', 50],
    [492, '山药种子', 'Yam Seeds', 60],
    [493, '蔓越莓种子', 'Cranberry Seeds', 240],
    [494, '甜菜种子', 'Beet Seeds', 20],
    [495, '春季种子', 'Spring Seeds', 35],
    [496, '夏季种子', 'Summer Seeds', 55],
    [497, '秋季种子', 'Fall Seeds', 45],
    [498, '冬季种子', 'Winter Seeds', 30],
    [499, '上古种子', 'Ancient Seeds', 30],
    [745, '草莓种子', 'Strawberry Seeds', 100],
    [299, '尾穗苋种子', 'Amaranth Seeds', 70],
    [301, '葡萄苗', 'Grape Starter', 60],
    [302, '啤酒花苗', 'Hops Starter', 30],
    [347, '稀有种子', 'Rare Seed', 1000, null, '长出甜宝石浆果'],
    [427, '郁金香球茎', 'Tulip Bulb', 10],
    [429, '蓝爵种子', 'Jazz Seeds', 15],
    [431, '向日葵种子', 'Sunflower Seeds', 20],
    [453, '罂粟种子', 'Poppy Seeds', 100],
    [455, '马鞭草种子', 'Spangle Seeds', 25],
    [425, '仙女种子', 'Fairy Seeds', 200],
    [802, '仙人掌种子', 'Cactus Seeds', 150],
    [833, '菠萝种子', 'Pineapple Seeds', 0],
    [831, '芋头块茎', 'Taro Tuber', 0],
    [628, '樱桃树苗', 'Cherry Sapling', 850],
    [629, '杏树苗', 'Apricot Sapling', 850],
    [630, '橙树苗', 'Orange Sapling', 1000],
    [631, '桃树苗', 'Peach Sapling', 1500],
    [632, '石榴树苗', 'Pomegranate Sapling', 1500],
    [633, '苹果树苗', 'Apple Sapling', 1000],
    [69, '香蕉树苗', 'Banana Sapling', 0],
    [835, '芒果树苗', 'Mango Sapling', 0],
    [251, '茶树苗', 'Tea Sapling', 500],
    [292, '红木种子', 'Mahogany Seed', 100],
    [309, '橡子', 'Acorn', 20],
    [310, '枫树种子', 'Maple Seed', 35],
    [311, '松果', 'Pine Cone', 26],
  ]);

  // ───────────────────────── 动物产品 ─────────────────────────
  grp('动物产品', 'Object', [
    [176, '鸡蛋', 'Egg', 50, 50],
    [174, '大鸡蛋', 'Large Egg', 95, 50],
    [180, '鸡蛋（褐）', 'Egg (Brown)', 50, 50],
    [182, '大鸡蛋（褐）', 'Large Egg (Brown)', 95, 50],
    [184, '牛奶', 'Milk', 125, -1],
    [186, '大瓶牛奶', 'Large Milk', 190, -1],
    [436, '山羊奶', 'Goat Milk', 225, -1],
    [438, '大瓶山羊奶', 'L. Goat Milk', 345, -1],
    [440, '羊毛', 'Wool', 340],
    [442, '鸭蛋', 'Duck Egg', 95, 50],
    [444, '鸭毛', 'Duck Feather', 250],
    [446, "兔子的脚", "Rabbit's Foot", 565],
    [305, '虚空蛋', 'Void Egg', 65, -1],
    [107, '恐龙蛋', 'Dinosaur Egg', 350],
    [289, '鸵鸟蛋', 'Ostrich Egg', 600],
    [928, '金蛋', 'Golden Egg', 500],
  ]);

  // ───────────────────────── 加工品（手工艺） ─────────────────────────
  grp('加工品', 'Object', [
    [340, '蜂蜜', 'Honey', 100],
    [342, '腌菜', 'Pickles', 0],
    [344, '果酱', 'Jelly', 0],
    [346, '啤酒', 'Beer', 200, 25],
    [348, '葡萄酒', 'Wine', 0],
    [350, '果汁', 'Juice', 0],
    [303, '淡啤酒', 'Pale Ale', 300, 20],
    [459, '蜂蜜酒', 'Mead', 200, 25],
    [424, '奶酪', 'Cheese', 230, 100],
    [426, '山羊奶酪', 'Goat Cheese', 400, 100],
    [428, '布料', 'Cloth', 470],
    [306, '蛋黄酱', 'Mayonnaise', 190, 15],
    [307, '鸭蛋黄酱', 'Duck Mayonnaise', 375, 20],
    [308, '虚空蛋黄酱', 'Void Mayonnaise', 275, -1],
    [807, '恐龙蛋黄酱', 'Dinosaur Mayonnaise', 800, 20],
    [432, '松露油', 'Truffle Oil', 1065, 38],
    [247, '油', 'Oil', 100, 8],
    [245, '糖', 'Sugar', 50, 0],
    [246, '小麦粉', 'Wheat Flour', 50, 0],
    [812, '鱼卵', 'Roe', 30, 20],
    [445, '鱼子酱', 'Caviar', 500, 80],
    [447, '熟成鱼卵', 'Aged Roe', 0, 30],
    [395, '咖啡', 'Coffee', 150, 3],
    [253, '三倍浓缩咖啡', 'Triple Shot Espresso', 450, 5],
    [614, '绿茶', 'Green Tea', 100, 5],
    [724, '枫糖浆', 'Maple Syrup', 200, 15],
    [725, '橡树树脂', 'Oak Resin', 150, 0],
    [726, '松焦油', 'Pine Tar', 100, 0],
    [772, '大蒜油', 'Oil of Garlic', 1000, 20],
    [773, '生命药水', 'Life Elixir', 500, 40],
  ]);

  // ───────────────────────── 肥料 · 鱼饵 ─────────────────────────
  grp('肥料鱼饵', 'Object', [
    [368, '基础肥料', 'Basic Fertilizer', 2],
    [369, '优质肥料', 'Quality Fertilizer', 10],
    [919, '豪华肥料', 'Deluxe Fertilizer', 40],
    [370, '基础保湿土', 'Basic Retaining Soil', 4],
    [371, '优质保湿土', 'Quality Retaining Soil', 5],
    [920, '豪华保湿土', 'Deluxe Retaining Soil', 20],
    [465, '生长激素', 'Speed-Gro', 20],
    [466, '豪华生长激素', 'Deluxe Speed-Gro', 40],
    [918, '超级生长激素', 'Hyper Speed-Gro', 30],
    [805, '树肥', 'Tree Fertilizer', 10],
    [685, '鱼饵', 'Bait', 1],
    [774, '野生鱼饵', 'Wild Bait', 15],
    [908, '魔法鱼饵', 'Magic Bait', 0],
    [703, '磁铁', 'Magnet', 15],
  ]);

  // ───────────────────────── 鱼类 ─────────────────────────
  grp('鱼类', 'Object', [
    [128, '河豚', 'Pufferfish', 200, -20],
    [129, '凤尾鱼', 'Anchovy', 30, 15],
    [130, '金枪鱼', 'Tuna', 100, 20],
    [131, '沙丁鱼', 'Sardine', 40, 15],
    [132, '鲷鱼', 'Bream', 45, 15],
    [136, '大口鲈鱼', 'Largemouth Bass', 100, 20],
    [137, '小口鲈鱼', 'Smallmouth Bass', 50, 20],
    [138, '虹鳟鱼', 'Rainbow Trout', 65, 20],
    [139, '鲑鱼', 'Salmon', 75, 20],
    [140, '西鲱', 'Walleye', 105, 20],
    [141, '河鲈', 'Perch', 55, 20],
    [142, '鲤鱼', 'Carp', 30, 15],
    [143, '鲶鱼', 'Catfish', 200, 20],
    [144, '梭子鱼', 'Pike', 100, 20],
    [145, '太阳鱼', 'Sunfish', 30, 15],
    [146, '红鲻鱼', 'Red Mullet', 75, 20],
    [147, '青鱼', 'Herring', 30, 15],
    [148, '鳗鱼', 'Eel', 85, 20],
    [149, '章鱼', 'Octopus', 150, 20],
    [150, '红鲷鱼', 'Red Snapper', 50, 20],
    [151, '鱿鱼', 'Squid', 80, 20],
    [154, '海参', 'Sea Cucumber', 75, 20],
    [155, '超级海参', 'Super Cucumber', 250, 20],
    [156, '幽灵鱼', 'Ghostfish', 45, 20],
    [158, '石鱼', 'Stonefish', 300, 20],
    [159, '深红鱼', 'Crimsonfish', 1500, 20, '传奇鱼'],
    [160, '琵琶鱼', 'Angler', 900, 20, '传奇鱼'],
    [161, '冰柱鱼', 'Ice Pip', 500, 20],
    [162, '熔岩鳗鱼', 'Lava Eel', 700, 20],
    [163, '传说之鱼', 'Legend', 5000, 20, '传奇鱼之首'],
    [164, '沙鱼', 'Sandfish', 75, 20],
    [165, '蝎子鲤', 'Scorpion Carp', 150, 20],
    [267, '比目鱼', 'Flounder', 100, 20],
    [269, '午夜鲤', 'Midnight Carp', 150, 20],
    [698, '鲟鱼', 'Sturgeon', 200, 20],
    [699, '虎鳟鱼', 'Tiger Trout', 150, 20],
    [700, '大头鱼', 'Bullhead', 75, 20],
    [701, '罗非鱼', 'Tilapia', 75, 20],
    [702, '鲻鱼', 'Chub', 50, 20],
    [704, '鲯鳅', 'Dorado', 100, 20],
    [705, '长鳍金枪鱼', 'Albacore', 75, 20],
    [706, '西鲱鱼', 'Shad', 60, 20],
    [707, '牙鳕', 'Lingcod', 120, 20],
    [708, '大比目鱼', 'Halibut', 80, 20],
    [715, '龙虾', 'Lobster', 120, 20],
    [716, '小龙虾', 'Crayfish', 75, 20],
    [717, '螃蟹', 'Crab', 100, 20],
    [734, '木棍鱼', 'Woodskip', 75, 20],
    [775, '冰河鱼', 'Glacierfish', 1000, 20, '传奇鱼'],
    [795, '虚空鲑鱼', 'Void Salmon', 150, 20],
    [796, '史莱姆鱼', 'Slimejack', 100, 20],
    [798, '午夜鱿鱼', 'Midnight Squid', 55, 20],
    [799, '幽灵鳍鱼', 'Spook Fish', 220, 20],
    [800, '软隐鱼', 'Blobfish', 500, 20],
    [836, '黄貂鱼', 'Stingray', 180, 20],
    [837, '狮子鱼', 'Lionfish', 100, 20],
    [838, '蓝盘丽鱼', 'Blue Discus', 120, 20],
    [898, '深红鱼之子', 'Son of Crimsonfish', 1500, 20],
    [899, '琵琶鱼女士', 'Ms. Angler', 900, 20],
    [900, '传说之鱼二世', 'Legend II', 5000, 20],
    [901, '放射性鲤鱼', 'Radioactive Carp', 1000, 20],
    [902, '小冰河鱼', 'Glacierfish Jr.', 1000, 20],
  ]);

  // ───────────────────────── 烹饪 ─────────────────────────
  grp('烹饪', 'Object', [
    [194, '煎蛋', 'Fried Egg', 35, 50],
    [195, '煎蛋卷', 'Omelet', 125, 100],
    [196, '沙拉', 'Salad', 110, 113],
    [197, '奶酪花椰菜', 'Cheese Cauliflower', 300, 138],
    [198, '烤鱼', 'Baked Fish', 100, 75],
    [199, '防风草汤', 'Parsnip Soup', 120, 85],
    [200, '什锦蔬菜', 'Vegetable Medley', 120, 165],
    [201, '丰盛早餐', 'Complete Breakfast', 350, 200],
    [202, '炸鱿鱼', 'Fried Calamari', 150, 80],
    [203, '奇怪的面包', 'Strange Bun', 225, 100],
    [204, '幸运午餐', 'Lucky Lunch', 250, 100],
    [205, '炒蘑菇', 'Fried Mushroom', 200, 135],
    [206, '披萨', 'Pizza', 300, 150],
    [207, '豆焖锅', 'Bean Hotpot', 100, 125],
    [208, '蜜汁山药', 'Glazed Yams', 200, 200],
    [209, '惊喜鲤鱼', 'Carp Surprise', 150, 90],
    [210, '土豆饼', 'Hashbrowns', 120, 90],
    [211, '松饼', 'Pancakes', 80, 90],
    [212, '鲑鱼晚餐', 'Salmon Dinner', 300, 125],
    [213, '鱼肉卷饼', 'Fish Taco', 500, 165],
    [214, '香脆鲈鱼', 'Crispy Bass', 150, 90],
    [215, '辣椒仔', 'Pepper Poppers', 200, 130],
    [216, '面包', 'Bread', 60, 50],
    [218, '东阴功汤', 'Tom Kha Soup', 250, 175],
    [219, '鳟鱼汤', 'Trout Soup', 100, 88],
    [220, '巧克力蛋糕', 'Chocolate Cake', 200, 150],
    [221, '粉红蛋糕', 'Pink Cake', 480, 250],
    [222, '大黄派', 'Rhubarb Pie', 400, 215],
    [223, '曲奇', 'Cookie', 140, 90],
    [224, '意大利面', 'Spaghetti', 120, 75],
    [225, '炸鳗鱼', 'Fried Eel', 120, 75],
    [226, '香辣鳗鱼', 'Spicy Eel', 175, 115],
    [227, '生鱼片', 'Sashimi', 75, 75],
    [228, '海苔卷', 'Maki Roll', 220, 100],
    [229, '玉米饼', 'Tortilla', 50, 50],
    [230, '红烧拼盘', 'Red Plate', 400, 240],
    [231, '茄子帕尔马', 'Eggplant Parmesan', 200, 175],
    [232, '米布丁', 'Rice Pudding', 260, 115],
    [233, '冰淇淋', 'Ice Cream', 120, 100],
    [234, '蓝莓馅饼', 'Blueberry Tart', 150, 125],
    [235, '秋日丰收', "Autumn's Bounty", 350, 220],
    [236, '南瓜汤', 'Pumpkin Soup', 300, 200],
    [237, '超级餐点', 'Super Meal', 220, 200],
    [238, '蔓越莓酱', 'Cranberry Sauce', 120, 125],
    [239, '南瓜馅料', 'Stuffing', 165, 170],
    [240, '农夫午餐', "Farmer's Lunch", 150, 200],
    [241, '生存汉堡', 'Survival Burger', 180, 125],
    [242, '海之料理', "Dish O' The Sea", 220, 150],
    [243, '矿工美食', "Miner's Treat", 200, 125],
    [244, '树根拼盘', 'Roots Platter', 100, 125],
    [265, '海泡布丁', 'Seafoam Pudding', 300, 175],
    [456, '海藻汤', 'Algae Soup', 100, 50],
    [457, '淡汤', 'Pale Broth', 150, 45],
    [604, '李子布丁', 'Plum Pudding', 260, 175],
    [605, '洋蓟蘸酱', 'Artichoke Dip', 210, 100],
    [606, '炒菜', 'Stir Fry', 335, 200],
    [607, '烤榛子', 'Roasted Hazelnuts', 270, 175],
    [608, '南瓜派', 'Pumpkin Pie', 385, 225],
    [609, '萝卜沙拉', 'Radish Salad', 300, 200],
    [610, '水果沙拉', 'Fruit Salad', 450, 263],
    [611, '黑莓馅饼', 'Blackberry Cobbler', 260, 175],
    [612, '蔓越莓糖', 'Cranberry Candy', 175, 125],
    [618, '意式烤面包', 'Bruschetta', 210, 113],
    [648, '凉拌卷心菜', 'Coleslaw', 345, 213],
    [649, '蕨菜烩饭', 'Fiddlehead Risotto', 350, 213],
    [651, '罂粟籽松饼', 'Poppyseed Muffin', 250, 150],
    [727, '杂鱼汤', 'Chowder', 135, 225],
    [728, '鱼汤', 'Fish Stew', 175, 213],
    [729, '法式蜗牛', 'Escargot', 125, 213],
    [730, '龙虾浓汤', 'Lobster Bisque', 205, 225],
    [731, '枫糖棒', 'Maple Bar', 300, 225],
    [732, '蟹肉饼', 'Crab Cakes', 275, 225],
    [733, '鲜虾鸡尾酒', 'Shrimp Cocktail', 160, 225],
    [434, '星之果实', 'Stardrop', 0, 250, '永久提升体力上限'],
  ]);

  // ───────────────────────── 农场设施（Object 命名空间） ─────────────────────────
  grp('农场设施', 'Object', [
    [8, '稻草人', 'Scarecrow', 0, null, '防乌鸦，半径 8 格'],
    [599, '洒水器', 'Sprinkler', 100, null, '浇灌上下左右 4 格'],
    [621, '优质洒水器', 'Quality Sprinkler', 450, null, '浇灌周围 8 格'],
    [645, '铱制洒水器', 'Iridium Sprinkler', 1000, null, '浇灌周围 24 格（5×5）'],
    [710, '蟹笼', 'Crab Pot', 0, null, '放入水中捕捞'],
    [322, '木栅栏', 'Wood Fence', 1],
    [323, '石栅栏', 'Stone Fence', 2],
    [324, '铁栅栏', 'Iron Fence', 4],
    [298, '硬木栅栏', 'Hardwood Fence', 10],
    [325, '栅栏门', 'Gate', 4],
    [328, '木地板', 'Wood Floor', 1],
    [329, '石地板', 'Stone Floor', 1],
    [331, '风化地板', 'Weathered Floor', 1],
    [333, '水晶地板', 'Crystal Floor', 1],
    [401, '草垫地板', 'Straw Floor', 1],
    [405, '木质小路', 'Wood Path', 1],
    [407, '碎石小路', 'Gravel Path', 1],
    [409, '鹅卵石小路', 'Cobblestone Path', 1],
    [411, '踏脚石小路', 'Stepping Stone Path', 1],
    [415, '石砖路', 'Brick Floor', 1],
  ]);

  // ───────────────────────── 机器 · 大型物件（BigCraftable 命名空间） ─────────────────────────
  grp('机器设备', 'BigCraftable', [
    [10, '蜂房', 'Bee House', 0],
    [12, '小桶', 'Keg', 0],
    [13, '熔炉', 'Furnace', 0],
    [15, '罐头瓶', 'Preserves Jar', 0],
    [16, '奶酪压榨机', 'Cheese Press', 0],
    [17, '纺织机', 'Loom', 0],
    [19, '榨油机', 'Oil Maker', 0],
    [20, '回收机', 'Recycling Machine', 0],
    [21, '结晶石室', 'Crystalarium', 0],
    [24, '蛋黄酱机', 'Mayonnaise Machine', 0],
    [25, '种子制造机', 'Seed Maker', 0],
    [90, '骨粉机', 'Bone Mill', 0],
    [101, '孵化器', 'Incubator', 0],
    [105, '树液采集器', 'Tapper', 0],
    [114, '木炭窑', 'Charcoal Kiln', 0],
    [127, '无尽财富雕像', 'Statue of Endless Fortune', 0],
    [128, '蘑菇箱', 'Mushroom Box', 0],
    [130, '箱子', 'Chest', 0],
    [154, '虫饵盒', 'Worm Bin', 0],
    [156, '史莱姆孵化器', 'Slime Incubator', 0],
    [158, '史莱姆蛋压榨机', 'Slime Egg-Press', 0],
    [160, '完美雕像', 'Statue of Perfection', 0],
    [163, '木桶', 'Cask', 0],
    [182, '晶球粉碎机', 'Geode Crusher', 0],
    [208, '工作台', 'Workbench', 0],
    [231, '太阳能板', 'Solar Panel', 0],
    [232, '石箱', 'Stone Chest', 0],
    [238, '迷你黑曜石塔', 'Mini-Obelisk', 0],
    [239, '农场电脑', 'Farm Computer', 0],
    [254, '鸵鸟孵化器', 'Ostrich Incubator', 0],
    [264, '重型树液采集器', 'Heavy Tapper', 0],
    [83, '邪恶雕像', 'Wicked Statue', 0],
  ]);

  // ───────────────────────── 戒指 ─────────────────────────
  grp('戒指', 'Ring', [
    [516, '微光戒指', 'Small Glow Ring', 0],
    [517, '光辉戒指', 'Glow Ring', 0],
    [518, '小磁力戒指', 'Small Magnet Ring', 0],
    [519, '磁力戒指', 'Magnet Ring', 0],
    [520, '史莱姆诱惑戒指', 'Slime Charmer Ring', 0],
    [521, '勇士戒指', 'Warrior Ring', 0],
    [522, '吸血鬼戒指', 'Vampire Ring', 0],
    [523, '野蛮戒指', 'Savage Ring', 0],
    [524, '尤巴之戒', 'Ring of Yoba', 0],
    [525, '坚固戒指', 'Sturdy Ring', 0],
    [526, '窃贼戒指', "Burglar's Ring", 0],
    [527, '铱之戒', 'Iridium Band', 0, null, '发光 + 吸引物品 + 攻击'],
    [529, '紫水晶戒指', 'Amethyst Ring', 0],
    [530, '黄玉戒指', 'Topaz Ring', 0],
    [531, '海蓝宝石戒指', 'Aquamarine Ring', 0],
    [532, '翡翠戒指', 'Jade Ring', 0],
    [533, '绿宝石戒指', 'Emerald Ring', 0],
    [534, '红宝石戒指', 'Ruby Ring', 0],
  ]);

  // ───────────────────────── 靴子 ─────────────────────────
  grp('靴子', 'Boots', [
    [504, '运动鞋', 'Sneakers', 150],
    [505, '雨靴', 'Rubber Boots', 250],
    [506, '皮靴', 'Leather Boots', 500],
    [507, '工作靴', 'Work Boots', 250],
    [508, '战斗靴', 'Combat Boots', 1500],
    [509, '苔原靴', 'Tundra Boots', 750],
    [510, '保暖靴', 'Thermal Boots', 1000],
    [511, '暗黑靴', 'Dark Boots', 1000],
    [512, '火行靴', 'Firewalker Boots', 1500],
    [513, '精灵之靴', 'Genie Shoes', 1500],
    [514, '太空靴', 'Space Boots', 2000],
    [515, '牛仔靴', 'Cowboy Boots', 750],
  ]);

  // ───────────────────────── 武器（精选） ─────────────────────────
  grp('武器', 'Weapon', [
    [4, '银河之剑', 'Galaxy Sword', 0, null, '五彩碎片在沙漠献祭获得'],
    [8, '黑曜石之刃', 'Obsidian Edge', 0],
    [9, '熔岩武士刀', 'Lava Katana', 0],
    [23, '银河匕首', 'Galaxy Dagger', 0],
    [29, '银河巨锤', 'Galaxy Hammer', 0],
    [62, '无限之刃', 'Infinity Blade', 0],
    [63, '无限之锤', 'Infinity Gavel', 0],
    [64, '无限匕首', 'Infinity Dagger', 0],
  ]);

  // ───────────────────────── 工具（1.6 用字符串 ID） ─────────────────────────
  grp('工具', 'Tool', [
    ['Axe', '斧头', 'Axe', 0],
    ['Hoe', '锄头', 'Hoe', 0],
    ['Pickaxe', '十字镐', 'Pickaxe', 0],
    ['Watering Can', '水壶', 'Watering Can', 0],
    ['Scythe', '镰刀', 'Scythe', 0],
    ['Golden Scythe', '黄金镰刀', 'Golden Scythe', 0],
    ['Fishing Rod', '钓竿', 'Fishing Rod', 0],
    ['Pan', '淘金盘', 'Copper Pan', 0],
    ['Milk Pail', '奶桶', 'Milk Pail', 0],
    ['Shears', '剪毛器', 'Shears', 0],
  ]);

  // ───────────────────────── 家具（少量确认项，其余靠导入扩充） ─────────────────────────
  grp('家具', 'Furniture', [
    [0, '橡木椅', 'Oak Chair', 0],
    [3, '胡桃木椅', 'Walnut Chair', 0],
    [6, '桦木椅', 'Birch Chair', 0],
    [9, '红木椅', 'Mahogany Chair', 0],
  ]);

  // ───────────────────────── 收尾：去重 + 索引 ─────────────────────────
  // 同一 (type,id) 只保留首条；不同 type 同数字 ID 属不同命名空间，互不冲突
  const seen = new Set();
  SDV.items = items.filter((it) => {
    const k = it.type + '|' + it.id;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });

  SDV.itemIndex = new Map();
  // 1) Object 优先占据裸数字键（保持既有 itemIndex.get('430') 语义）
  for (const it of SDV.items) {
    if (it.type !== 'Object') continue;
    SDV.itemIndex.set(it.id, it);
    SDV.itemIndex.set(it.qid, it);
  }
  // 2) 其它类型登记限定键；裸数字键仅在空闲时补登
  for (const it of SDV.items) {
    if (it.type === 'Object') continue;
    SDV.itemIndex.set(it.qid, it);
    if (!SDV.itemIndex.has(it.id)) SDV.itemIndex.set(it.id, it);
  }

  // 分类清单（手册分类浏览用），保持插入顺序
  SDV.itemCategories = Array.from(new Set(SDV.items.map((it) => it.category)));
  SDV.itemsBuiltinCount = SDV.items.length;
  SDV.itemsImportedCount = 0;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
