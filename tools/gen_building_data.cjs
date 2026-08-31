const fs=require('fs');
const bld=require('/Users/liushile/Downloads/星露谷物语存档分析/Content (unpacked)/Data/Buildings.json');
const {PNG}=require('/Users/liushile/.workbuddy/binaries/node/workspace/node_modules/pngjs');
const base='/Users/liushile/Downloads/星露谷物语存档分析/Content (unpacked)/';
function parseOff(s){ if(!s) return [0,0]; const m=String(s).trim().split(/[,\s]+/).map(Number); return [m[0]||0, m[1]||0]; }
function texRel(tex){ return (tex||'').replace(/\\/g,'/') + '.xnb'; }
function texDims(tex){ const p=base+tex.replace(/\\/g,'/')+'.png'; if(!fs.existsSync(p)) return null; const png=PNG.sync.read(fs.readFileSync(p)); return [png.width,png.height]; }
const out={};
for(const [k,v] of Object.entries(bld)){
  const rel=texRel(v.Texture);
  const sr=v.SourceRect||{};
  let sw=sr.Width, sh=sr.Height, sx=sr.X||0, sy=sr.Y||0;
  if(!sw||!sh){ const d=texDims(v.Texture); if(d){ sw=d[0]; sh=d[1]; sx=0; sy=0; } }
  if(!sw||!sh) continue;
  const [dx,dy]=parseOff(v.DrawOffset);
  out[k]={ rel, sx, sy, sw, sh, dx, dy };
}
// Fish Pond 是多帧动画纹理（160x176），整张会画出水波动画帧；取左上 80x112 作为静态底。
if(out['Fish Pond']) { out['Fish Pond'].sw=80; out['Fish Pond'].sh=112; }
// 1.6 存档里的紧凑别名
out.GreenhouseBuilding = out.Greenhouse;
out.ShippingBin = out['Shipping Bin'];
out.PetBowl = out['Pet Bowl'];

const js = '/* Auto-generated from Data/Buildings.json (SDV 1.6.15). 建筑源矩形 + 绘制偏移。\n' +
' * 字段：rel=纹理相对路径(.xnb)，sx/sy/sw/sh=源矩形，dx/dy=DrawOffset(像素)。\n' +
' * 重新生成：node tools/gen_building_data.cjs\n */\n' +
'(function(root){ const SDV=root.SDV=root.SDV||{}; SDV.buildingsData=' +
JSON.stringify(out) + '; })(typeof window!=="undefined"?window:globalThis);\n';
fs.writeFileSync('/Users/liushile/WorkBuddy/2026-08-30-11-00-54/sdv_save_analysis/sdv-save-editor/js/data/buildings_data.js', js);
console.log('written js/data/buildings_data.js with', Object.keys(out).length, 'buildings');
