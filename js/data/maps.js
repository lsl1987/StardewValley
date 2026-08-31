/* data/maps.js — 地图尺寸 / 房间矩形 / 水域区域（详细设计 §11.2 / §11.5，可覆盖） */
(function (root) {
  const SDV = (root.SDV = root.SDV || {});
  SDV.maps = {
    MAP_SIZES: {
      Farm: { w: 80, h: 65, verified: true },
      FarmHouse: { w: 48, h: 30, note: '1.6 含装修改造后的上限，实测本档家具 X∈[21,45] Y∈[11,29]' },
      Greenhouse: { w: 28, h: 15 },
      Shed: { w: 17, h: 12 },
      Coop: { w: 17, h: 13 },
      Barn: { w: 21, h: 15 },
      Cellar: { w: 25, h: 15 },
      IslandFarmHouse: { w: 40, h: 24 },
    },
    FARMHOUSE_ROOMS: [
      { id: 'LivingRoom', zh: '客厅', rect: [0, 0, 20, 12] },
      { id: 'Kitchen', zh: '厨房', rect: [20, 0, 14, 12] },
      { id: 'Bedroom', zh: '卧室', rect: [34, 0, 14, 12] },
      { id: 'Hallway', zh: '走廊', rect: [0, 12, 48, 6] },
      { id: 'Nursery', zh: '育儿室', rect: [0, 18, 16, 12] },
      { id: 'DiningRoom', zh: '餐厅', rect: [16, 18, 16, 12] },
      { id: 'Attic', zh: '阁楼', rect: [32, 18, 16, 12] },
    ],
    FARM_WATER_REGIONS: [], // 程序化绘制水域用，预留
  };
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
