import { defineConfig } from 'vite';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { readFileSync } from 'fs';
import cssInjectedByJsPlugin from 'vite-plugin-css-injected-by-js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf-8'));
const banner = `/*! LiteCWDComments widget v${pkg.version} */`;

// 产物复制（litecwd.js / index.d.ts）统一由 scripts/postbuild.js 处理，
// 不在这里用 vite 钩子，避免 library mode 下钩子执行时机不确定。

export default defineConfig({
	plugins: [cssInjectedByJsPlugin()],
	server: {
		host: true,
	},
	resolve: {
		alias: {
			'@': resolve(__dirname, 'src'),
		},
	},
	build: {
		lib: {
			name: 'LiteCWDComments',
			entry: resolve(__dirname, 'src/index.js'),
			formats: ['es', 'umd'],
			fileName: (format) => {
				if (format === 'es') return 'litecwd.es.js';
				return 'litecwd.umd.js';
			},
		},
		rollupOptions: {
			output: {
				exports: 'named',
				banner,
			},
		},
		sourcemap: false,
		minify: 'terser',
		terserOptions: {
			compress: {
				drop_console: true,
			},
		},
	},
});
