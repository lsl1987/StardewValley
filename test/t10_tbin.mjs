// TBin map parser integration test against the user's real SDV 1.6 Content.
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
globalThis.window = globalThis;
require('../js/data/tbin.js');
const XNB = require('/Users/liushile/.workbuddy/binaries/node/workspace/node_modules/xnb/dist/xnb.cjs');
const path = '/Users/liushile/StardewContent/Maps/Farm.xnb';
const bytes = fs.readFileSync(path);
const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
const result = await XNB.unpackToContent({ name: 'Farm.xnb', arrayBuffer: async () => buffer });
const map = globalThis.SDV.tbin.parse(await result.content.arrayBuffer());
const names = map.layers.map((l) => l.id);
const hasWaterMetadata = map.sheets.some((s) => Object.keys(s.properties).some((k) => /@Water$/.test(k)));
let ok = result.type === 'TBin' && map.width === 80 && map.height === 65 && names.includes('Back') && names.includes('Buildings') && names.includes('Front') && map.sheets.length > 0 && hasWaterMetadata;
console.log((ok ? '✅' : '❌') + ` Farm.tBIN ${map.width}×${map.height}; layers=${names.join(', ')}; sheets=${map.sheets.length}; waterMetadata=${hasWaterMetadata}`);
process.exit(ok ? 0 : 1);
