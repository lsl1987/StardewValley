# 星露谷物语存档编辑器（Stardew Valley Save Editor）

纯静态、零依赖的浏览器端存档编辑器。适用于游戏版本 1.6.x。

## 运行方式
- 双击 `启动.command`（macOS）或 `启动.bat`（Windows），或用浏览器直接打开 `index.html`。
- 支持 `file://` 直接运行（脚本以非 ESM 的 `<script>` 顺序加载，挂载到 `window.SDV`）。
- 打开存档：拖入存档文件（无扩展名，形如 `农场名_数字ID`）或点「打开存档」。**导入不再限制扩展名**，无后缀的存档也能选中。

## 导入 / 导出 与游戏目录
- **导入**：存档本身**没有文件后缀**（如 `滔滔浩浩_392399889`）。用「打开存档」直接选中游戏目录里的原文件，或在界面里把文件拖入即可。
- **导出（保存）**：
  - 「保存 Ctrl+S」默认导出**无后缀**的文件（与游戏一致），可直接放进存档目录。
  - 若一开始就用「打开存档」从游戏 `Saves` 目录里选中了原文件，点「保存」会**原地写回原文件**（File System Access），无需手动复制，最稳妥。
  - 「导出.xml副本」仅用于在你自己的编辑器/文本工具里查看内容，**游戏不读取 `.xml` 后缀**。
- **游戏存档目录**（文件名须与所在文件夹名完全一致、无后缀）：
  - macOS：`~/Library/Application Support/StardewValley/Saves/<农场名>_<数字>/<农场名>_<数字>`
  - Windows：`%AppData%\StardewValley\Saves\<农场名>_<数字>\<农场名>_<数字>`
- **关于“Unix 可执行文件”**：macOS 的 Finder 对**任何无后缀文件**都会显示成「Unix 可执行文件」，这只是显示标签，**不代表内容损坏**，文件本身就是普通 XML 存档。游戏没读到通常是文件名/文件夹没对齐——请确认内层文件名与文件夹名一字不差（含数字 ID），且无 `.xml` 后缀。若名字不对，游戏会把它当成损坏/空白存档而新建一份，看起来就像“恢复了一个同名文件”。

## 模块
| 模块 | 状态 | 说明 |
|------|------|------|
| M1 人物属性 | ✅ | 财富/状态、技能与经验、职业技能（V07/V08 一键修复）、外观、背包 |
| M2 邻居关系 | ✅ | 31 位 NPC 好感度滑块 + 关系状态，可建立/修改关系 |
| M3 事件进度 | ✅ | eventsSeen / secretNotesSeen / 献祭包 / specialOrders / 制作·烹饪配方解锁 |
| M4 农场地图 | ✅ | 参考 stardewdesigner 的农场规划器：缩放/平移、图层开关、作物生长阶段、覆盖叠加、物品面板、检视+批量成熟/浇水、PNG 导出。**双轨贴图：默认 46 个 AI 风格化 32×32 精灵（内联 base64，零依赖/可离线）；可选「加载游戏贴图」从你本机 `<Stardew Valley>/Content/` 用 `xnb.js` 解析真实 tilesheet（File System Access API），1:1 还原游戏原版 16×16 像素艺术** |
| M5 室内编辑 | ✅ | 家具/壁纸/地板编辑 |
| M6 物品速查 | ✅ | 按 ID / 中文名 / 英文名检索；**无需打开存档即可查询**；支持「导入游戏目录」扩充 |

## 关键设计
- **P1 字节级保真**：DOM 原地修改 + `XMLSerializer`，序列化结果与原存档逐字节一致（已用 3.3MB 与 7.1MB 两份真实存档验证）。
- **事务/撤销**：所有写操作封装为 `Command`，支持撤销/重做与改动清单。
- **路径 DSL**：`SaveGame.player.money`、`{Key}` 字典、`{Vector2(x,y)}`、`[n]` 索引。

## 测试
```
node test/t1_roundtrip.mjs   # T1 字节级往返 + T2 改值/撤销（两份存档）
node test/t3_module_edit.mjs # T3 模块写回往返（职业/好感度/金币/经验）
node test/smoke.mjs          # DOM 冒烟（M1/M2/M6 渲染与交互，含真实输入框 change 路径）
node test/t4_export.mjs      # 导出文件名不被浏览器强制加 .xml 后缀
node test/t5_save_disk.mjs   # 复现「改金币→序列化→落盘」真实链路，证明修改进入字节
```
开发基准存档：`滔滔浩浩_392399889`（7.1MB，36 位关系，48 格背包）。

> ⚠️ 修改前务必备份原存档。本工具不校验游戏可加载性之外的全部规则，请谨慎使用。

## 100% 原版画质（加载游戏 Tilesheet）

工具栏的 **「🎨 加载游戏贴图」** 按钮会让你选 `<Stardew Valley>/Content/` 目录（Chrome / Edge 浏览器，macOS / Win 均可），然后：

1. 用 [xnb.js](https://github.com/lybell-art/xnb-js)（LGPL-3.0，已 vendored 到 `js/lib/xnb.es5.min.js`）解析 `TileSheets/`、`Buildings/`、`Maps/` 等目录下的 XNB 文件（含 LZX 解压 + DXT 纹理解码）
2. 缓存到 IndexedDB（key 为相对 Content/ 路径），下次秒开
3. 农场地图渲染时按 `js/data/tile_coords.js` 里的映射表，从真实 tilesheet 抠 16×16 块

不加载也能用——自动回退到 AI 风格精灵 + 程序化色块兜底。**资源全部本地运行，游戏贴图不打包进编辑器、不外发**。

### 原生农场底图（烘焙整图）

农场地图的**静态结构**（地面、水域、山体、原生道路、崖壁/树冠遮挡）不再依赖运行时逐 tile 重拼，而是参照
[stardew-valley-designer](https://github.com/AzimMuradov/stardew-valley-designer) 的做法，在离线阶段把 `Farm.tBIN`
烘焙成整张 `bg` / `fg` PNG（标准农场 1280×1040），运行时直接铺底，再叠加存档里的建筑/作物/树木/物品。这样即使不加载游戏
tilesheet，底图也是像素级原版。

烘焙产物位于 `assets/layouts/farm-{类型}-{季节}-{bg|fg}.png`，覆盖 7 种农场类型 × 4 季。当你升级游戏版本、或想重新生成时：

```bash
node tools/bake_farm_map.cjs /Users/liushile/StardewContent assets/layouts
```

烘焙脚本用项目内 `js/data/tbin.js` 解析 tBIN 地图，用 `xnb.cjs` 解出四季 tilesheet，再按层做 source-over 合成。

### 实体贴图（建筑/作物/树/果树，数据驱动）

解包 `Stardew Valley/Content` 后，可以直接从 JSON 数据生成精确的实体贴图定位：

- `js/data/buildings_data.js` 来自 `Data/Buildings.json`（建筑源矩形 + DrawOffset），
  生成命令：`node tools/gen_building_data.cjs`
- `js/data/fruit_trees_data.js` 来自 `Data/FruitTrees.json`（果树 → fruitTrees 行号）
- 树类型 → 图集映射对齐 `Data/WildTrees.json`（橡树=tree1、枫树=tree2、松树=tree3、
  桃花心木=tree_palm、蘑菇=蘑菇树、棕榈=tree_palm2）
- 作物精灵使用存档里的 `rowInSpriteSheet` 直接定位 `TileSheets/crops.xnb`

### 坐标校准（若某类瓦片位置不对）

`js/data/tile_coords.js` 里的 (row,col) 映射表以 SDV 1.6 社区资料为基准、并经 xnb.js 实测，但不同游戏版本/模改可能略有偏差。如果加载后**某类地形/作物/树/栅栏**落在了错误的格子：

1. 点工具栏 **「📐 校准贴图」** 打开校准面板。
2. 选「目标类型」（如 草 / 小路·鹅卵石 / 玉米 / 橡树 / 木栅栏）；面板会自动推荐对应的 sheet（草→`*_outdoors`、作物→`crops`、树→`*_trees`、栅栏→`fences`）。
3. 在下方网格里**点中正确瓦片**即可。坐标立即生效并写入浏览器 `localStorage`（key：`sdv.tileCoords.overrides`），刷新不丢。
4. 想重来：面板里「清除本类校准」可单独撤销某一类；`SDV.tileCoords.clearAllOverrides()` 可清空全部。

> 建筑（农舍/温室/谷仓/筒仓/出货箱等）来自各自独立的 `Buildings/<名>.xnb`，整图抠取，通常无需校准。
