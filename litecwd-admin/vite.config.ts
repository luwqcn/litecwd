import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

// 后台要连的 API 地址：优先用环境变量，其次读 package.json 的 litecwdApiBaseUrl，
// 这样新 clone 的仓库不用另建 .env 也能构建出正确的默认值。
const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

export default defineConfig({
	plugins: [vue()],
	server: {
		host: true,
		port: 1226,
	},
	define: {
		'import.meta.env.VITE_API_BASE_URL': JSON.stringify(
			(process.env.VITE_API_BASE_URL || pkg.litecwdApiBaseUrl || '').trim(),
		),
	},
	// public/ 里只放 _redirects（SPA 回退），由发布脚本在构建后直接拷进 dist。
	// 让 vite 跳过这一步：某些受限环境里 copyDir 会被拦。
	publicDir: false,
});
