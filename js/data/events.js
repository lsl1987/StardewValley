/* data/events.js — 事件 ID 词典（M3 事件进度 + 搜索）
 * Q6：内置常见事件表，覆盖 12 位可恋爱对象的 2/4/6/8/10/14 心事件 + 主要节日 + 关键剧情。
 * 后续可从各 NPC 页 / Data/Events 全量扩充（wiki 抓取为持续过程）。
 * 字段：{id, zh, npc?, hearts?, type}
 */
(function (root) {
  const SDV = (root.SDV = root.SDV || {});
  const list = [];
  const push = (id, zh, extra) => list.push(Object.assign({ id: String(id), zh }, extra || {}));

  // 12 位可恋爱对象的心事件（vanilla 已知 ID 区间）
  const HEART_BASE = {
    Abigail: 390597, Alex: 388983, Elliott: 1501001, Emily: 390603, Haley: 390609,
    Harvey: 390615, Leah: 390621, Maru: 390627, Penny: 390633, Sam: 390639,
    Sebastian: 390645, Shane: 390651,
  };
  const ZH = {
    Abigail: '阿比盖尔', Alex: '阿历克斯', Elliott: '艾利欧特', Emily: '艾米丽', Haley: '海莉',
    Harvey: '哈维', Leah: '莉亚', Maru: '玛鲁', Penny: '潘妮', Sam: '山姆',
    Sebastian: '塞巴斯蒂安', Shane: '谢恩',
  };
  const HEARTS = [2, 4, 6, 8, 10, 14];
  for (const [npc, base] of Object.entries(HEART_BASE)) {
    HEARTS.forEach((h, i) => push(base + i, `${ZH[npc]} ${h} 心事件`, { npc, hearts: h, type: 'heart' }));
  }

  // 节日（字符串 ID）
  const festivals = [
    ['festival_spring13', '复活节（彩蛋节）'],
    ['festival_spring24', '花舞节'],
    ['festival_summer11', '月光水母舞会'],
    ['festival_summer28', '鲑鱼钓鱼 derby'],
    ['festival_fall16', '星露谷博览会'],
    ['festival_fall27', '精灵节（万圣节）'],
    ['festival_winter8', '冰钓节'],
    ['festival_winter15', '夜市（第1天）'],
    ['festival_winter16', '夜市（第2天）'],
    ['festival_winter17', '夜市（第3天）'],
    ['festival_winter25', '冬日星盛宴'],
  ];
  festivals.forEach(([id, zh]) => push(id, zh, { type: 'festival' }));

  // 关键剧情 / 杂项（来自本存档出现 + 常见）
  [
    ['60367', '谢恩相关剧情（旧版事件）', {}],
    ['739330', '剧情事件（待校准）', {}],
    ['1590166', '剧情事件（待校准）', {}],
    ['100162', '通用剧情事件', {}],
    ['prizeTicketIntro', '奖券介绍事件', {}],
    ['marnieIntro', '马妮介绍事件', {}],
    ['spring_2_2', '春季第2年剧情', {}],
    ['summer_2_2', '夏季第2年剧情', {}],
    ['fall_2_2', '秋季第2年剧情', {}],
    ['winter_2_2', '冬季第2年剧情', {}],
    ['grandpa', '爷爷评价（完美度）事件', {}],
    ['ccBoilerRoom', '社区中心锅炉房完成事件', {}],
    ['ccPantry', '社区中心茶水间完成事件', {}],
    ['ccCraftsRoom', '社区中心工艺室完成事件', {}],
    ['ccFishTank', '社区中心鱼缸完成事件', {}],
    ['ccVault', '社区中心金库完成事件', {}],
    ['ccBulletin', '社区中心布告栏完成事件', {}],
    ['SkullCavern', '骷髅洞相关事件', {}],
    ['qiChallenge', '齐先生挑战事件', {}],
    ['movieInvite', '电影院邀约事件', {}],
  ].forEach(([id, zh, ex]) => push(id, zh, Object.assign({ type: 'story' }, ex)));

  SDV.events = list;
  SDV.eventIndex = new Map();
  for (const e of list) if (!SDV.eventIndex.has(e.id)) SDV.eventIndex.set(e.id, e);
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
