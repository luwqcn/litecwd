/**
 * 构建后处理：复制 UMD 产物为 litecwd.js，并复制类型声明。
 *
 * 独立于 vite 钩子执行，避免 library mode 下 closeBundle/writeBundle
 * 时机不确定导致产物缺失。
 */
import { copyFileSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, '..');

const tasks = [
  { src: 'dist/litecwd.umd.js', dest: 'dist/litecwd.js', label: 'UMD -> litecwd.js' },
  { src: 'src/index.d.ts', dest: 'dist/index.d.ts', label: 'index.d.ts' },
  { src: 'src/index.d.ts', dest: 'dist/litecwd.es.d.ts', label: 'litecwd.es.d.ts' },
  { src: 'src/index.d.ts', dest: 'dist/litecwd.umd.d.ts', label: 'litecwd.umd.d.ts' },
];

for (const t of tasks) {
  try {
    copyFileSync(resolve(root, t.src), resolve(root, t.dest));
    console.log(`[postbuild] Copied ${t.src} -> ${t.dest}`);
  } catch (e) {
    console.error(`[postbuild] Failed to copy ${t.src} -> ${t.dest}: ${e.message}`);
  }
}
