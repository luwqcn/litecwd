import { defineConfig, loadEnv } from 'vite';
import vue from '@vitejs/plugin-vue';

// VITE_* 交给 Vite 自己注入到 import.meta.env；
// 原来的 define 用 process.env 读 .env（Vite 不会加载进去），结果把地址覆盖成空字符串。
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  return {
    plugins: [vue()],
    server: {
      host: true,
      port: 1226,
    },
    define: {
      'import.meta.env.VITE_API_BASE_URL': JSON.stringify((env.VITE_API_BASE_URL || '').trim()),
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks: {
            echarts: ['echarts'],
          },
        },
      },
    },
    // public/ 里只放 _redirects（SPA 回退），由发布脚本在构建后直接拷进 dist。
    // 让 vite 跳过这一步：某些受限环境里 copyDir 会被拦。
    publicDir: false,
  };
});
