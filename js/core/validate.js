/* core/validate.js — 校验规则（详细设计 §6.3）
 * 返回 Issue[]：{level:'error'|'warn'|'info', path, label, message, fix?}
 */
(function (root) {
  const SDV = (root.SDV = root.SDV || {});
  const P = SDV.P;

  // 技能 id → 存档中的等级字段名（顺序：0 耕种 / 1 钓鱼 / 2 采集 / 3 采矿 / 4 战斗）
  const SKILL_LEVEL_FIELD = ['farmingLevel', 'fishingLevel', 'foragingLevel', 'miningLevel', 'combatLevel'];

  // 读取 professions 列表（<professions><int>...</int></professions>）
  function getProfessionIds(ctx) {
    const el = P.resolve(ctx, 'SaveGame.player.professions');
    if (!el || !el.children) return [];
    return Array.from(el.children)
      .filter((c) => c.tagName === 'int')
      .map((c) => SDV.U.num(c.textContent))
      .filter((n) => Number.isFinite(n));
  }

  function professionName(id) {
    const p = SDV.enums.PROFESSIONS.find((x) => x.id === id);
    return p ? `${p.name}(${p.en})` : `ID ${id}`;
  }

  // V07 职业一致性：同一技能 5 级互斥、10 级互斥、10 级须有正确前置
  // V08 职业-技能等级匹配：等级不足不可持有对应职业
  function validateProfessions(ctx) {
    const issues = [];
    const ids = getProfessionIds(ctx);
    const set = new Set(ids);
    const PRO = SDV.enums.PROFESSIONS;

    for (let skill = 0; skill < 5; skill++) {
      const lvl = SDV.U.num(P.getText(ctx, `SaveGame.player.${SKILL_LEVEL_FIELD[skill]}`), 0);
      const L5 = PRO.filter((p) => p.skill === skill && p.tier === 5 && set.has(p.id));
      const L10 = PRO.filter((p) => p.skill === skill && p.tier === 10 && set.has(p.id));

      // V07：5 级互斥
      if (L5.length > 1) {
        issues.push({ level: 'error', path: 'professions', label: 'V07 职业冲突',
          message: `${SDV.enums.SKILLS[skill].zh}：同时存在多个 5 级职业（${L5.map((p) => p.name).join(' / ')}），只能选其一` });
      }
      // V07：10 级互斥
      if (L10.length > 1) {
        issues.push({ level: 'error', path: 'professions', label: 'V07 职业冲突',
          message: `${SDV.enums.SKILLS[skill].zh}：同时存在多个 10 级职业（${L10.map((p) => p.name).join(' / ')}），只能选其一` });
      }
      // V07：10 级前置缺失
      const chosen5 = L5[0] || null;
      for (const p of L10) {
        if (!chosen5 || p.parent !== chosen5.id) {
          issues.push({ level: 'error', path: 'professions', label: 'V07 前置缺失',
            message: `${p.name} 缺少前置 5 级职业 ${chosen5 ? chosen5.name : '(无)'}` });
        }
      }
      // V08：技能等级不足却持有职业
      for (const p of [...L5, ...L10]) {
        const need = p.tier;
        if (lvl < need) {
          issues.push({ level: 'warn', path: 'professions', label: 'V08 等级不足',
            message: `持有 ${p.name}（需 ${need} 级），但 ${SDV.enums.SKILLS[skill].zh} 仅 ${lvl} 级` });
        }
      }
    }
    return issues;
  }

  function runAll(ctx) {
    const issues = [];
    // V01 金币溢出
    const money = SDV.U.num(P.getText(ctx, 'SaveGame.player.money'));
    if (money > SDV.MONEY_MAX) issues.push({ level: 'error', path: 'SaveGame.player.money', label: 'V01 金币溢出', message: `金币 ${money} 超过 int32 上限 ${SDV.MONEY_MAX}，游戏内会变负数` });
    if (money < 0) issues.push({ level: 'error', path: 'SaveGame.player.money', label: 'V01 金币为负', message: `金币为负（${money}），异常` });
    // V07/V08 职业一致性
    issues.push(...validateProfessions(ctx));
    return issues;
  }

  SDV.validate = { runAll, validateProfessions, getProfessionIds };
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
