// 统一回归入口：依次运行全部测试套件（t1/t3/t4/t5/t6/smoke），
// 每个子进程单独分配较大堆（7MB 存档 + 多次序列化往返对内存较敏感），
// 最后汇总 PASS/FAIL。跨平台（Node 直接运行即可，无需 shell）。
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __dir = path.dirname(fileURLToPath(import.meta.url));
const SUITES = ['t1_roundtrip', 't3_module_edit', 't4_export', 't5_save_disk', 't6_module_m345', 't7_import', 't8_farm', 't9_manual', 'smoke'];
const NODE = process.execPath;
const HEAP = '4096'; // MB，避免大存档多次往返触发 OOM

function run(name) {
  return new Promise((resolve) => {
    const child = spawn(NODE, [`--max-old-space-size=${HEAP}`, path.join(__dir, `${name}.mjs`)], {
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let out = '';
    child.stdout.on('data', (d) => (out += d));
    child.stderr.on('data', (d) => (out += d));
    child.on('close', (code) => resolve({ name, code, out }));
  });
}

let allOk = true;
console.log(`\n星露谷存档编辑器 — 回归测试（${SUITES.length} 套件，堆=${HEAP}MB）\n`);
for (const s of SUITES) {
  const { name, code, out } = await run(s);
  const ok = code === 0;
  if (!ok) allOk = false;
  // 仅打印每套件的结论行，避免刷屏
  const tail = out.split('\n').filter((l) => l.trim()).slice(-2).join(' | ');
  console.log(`${ok ? '✅' : '❌'} ${name.padEnd(14)} exit=${code}  ${tail}`);
}
console.log(`\n==== 总结果：${allOk ? '🎉 全部通过' : '💥 存在失败'} ====\n`);
process.exit(allOk ? 0 : 1);
