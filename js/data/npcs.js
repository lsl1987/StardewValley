/* data/npcs.js — 31 个 NPC（详细设计 §8.1） */
(function (root) {
  const SDV = (root.SDV = root.SDV || {});
  // id, zh, birthday{season,day}, datable, gender, home
  SDV.npcs = [
    { id: 'Lewis', zh: '刘易斯', birthday: { season: 'spring', day: 7 }, datable: false, gender: 'Male', home: '镇长家' },
    { id: 'Robin', zh: '罗宾', birthday: { season: 'fall', day: 21 }, datable: false, gender: 'Female', home: '木匠小屋' },
    { id: 'Shane', zh: '谢恩', birthday: { season: 'summer', day: 20 }, datable: true, gender: 'Male', home: '马妮牧场' },
    { id: 'Marnie', zh: '马妮', birthday: { season: 'winter', day: 18 }, datable: false, gender: 'Female', home: '马妮牧场' },
    { id: 'Gus', zh: '格斯', birthday: { season: 'summer', day: 8 }, datable: false, gender: 'Male', home: '沙龙' },
    { id: 'Pierre', zh: '皮埃尔', birthday: { season: 'spring', day: 26 }, datable: false, gender: 'Male', home: '杂货店' },
    { id: 'Maru', zh: '玛鲁', birthday: { season: 'summer', day: 10 }, datable: true, gender: 'Female', home: '科学屋' },
    { id: 'Demetrius', zh: '德米特里厄斯', birthday: { season: 'summer', day: 19 }, datable: false, gender: 'Male', home: '科学屋' },
    { id: 'Linus', zh: '莱纳斯', birthday: { season: 'winter', day: 3 }, datable: false, gender: 'Male', home: '帐篷' },
    { id: 'Sam', zh: '山姆', birthday: { season: 'summer', day: 17 }, datable: true, gender: 'Male', home: '萨姆家' },
    { id: 'Harvey', zh: '哈维', birthday: { season: 'winter', day: 14 }, datable: true, gender: 'Male', home: '诊所' },
    { id: 'Leah', zh: '莉亚', birthday: { season: 'winter', day: 23 }, datable: true, gender: 'Female', home: '莉亚小屋' },
    { id: 'Caroline', zh: '卡洛琳', birthday: { season: 'winter', day: 7 }, datable: false, gender: 'Female', home: '杂货店' },
    { id: 'Abigail', zh: '阿比盖尔', birthday: { season: 'fall', day: 13 }, datable: true, gender: 'Female', home: '皮埃尔家' },
    { id: 'Emily', zh: '艾米丽', birthday: { season: 'spring', day: 27 }, datable: true, gender: 'Female', home: '沙龙楼上' },
    { id: 'Vincent', zh: '文森特', birthday: { season: 'spring', day: 4 }, datable: false, gender: 'Male', home: '萨姆家' },
    { id: 'Jodi', zh: '乔迪', birthday: { season: 'fall', day: 11 }, datable: false, gender: 'Female', home: '乔迪家' },
    { id: 'Evelyn', zh: '伊夫林', birthday: { season: 'winter', day: 20 }, datable: false, gender: 'Female', home: '黑smith附近' },
    { id: 'Pam', zh: '帕姆', birthday: { season: 'spring', day: 18 }, datable: false, gender: 'Female', home: '拖车' },
    { id: 'Elliott', zh: '艾利欧特', birthday: { season: 'fall', day: 5 }, datable: true, gender: 'Male', home: '艾利欧特小屋' },
    { id: 'Penny', zh: '潘妮', birthday: { season: 'fall', day: 2 }, datable: true, gender: 'Female', home: '拖车' },
    { id: 'Haley', zh: '海莉', birthday: { season: 'spring', day: 14 }, datable: true, gender: 'Female', home: '黑smith附近' },
    { id: 'Clint', zh: '克林特', birthday: { season: 'winter', day: 26 }, datable: false, gender: 'Male', home: '铁匠铺' },
    { id: 'Willy', zh: '威利', birthday: { season: 'winter', day: 12 }, datable: false, gender: 'Male', home: '码头' },
    { id: 'Alex', zh: '阿历克斯', birthday: { season: 'summer', day: 13 }, datable: true, gender: 'Male', home: '乔迪家' },
    { id: 'Jas', zh: '贾斯', birthday: { season: 'summer', day: 4 }, datable: false, gender: 'Female', home: '马妮牧场' },
    { id: 'George', zh: '乔治', birthday: { season: 'winter', day: 24 }, datable: false, gender: 'Male', home: '黑smith附近' },
    { id: 'Sebastian', zh: '塞巴斯蒂安', birthday: { season: 'winter', day: 10 }, datable: true, gender: 'Male', home: '科学屋地下室' },
    { id: 'Wizard', zh: '法师', birthday: { season: 'winter', day: 24 }, datable: false, gender: 'Male', home: '法师塔' },
    { id: 'Sandy', zh: '桑迪', birthday: { season: 'fall', day: 15 }, datable: false, gender: 'Female', home: '绿洲' },
    { id: 'Krobus', zh: '克罗布斯', birthday: { season: 'winter', day: 1 }, datable: true, gender: 'Other', home: '下水道', roommate: true },
  ];
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
