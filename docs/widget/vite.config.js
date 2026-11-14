import { defineConfig } from 'vite';
import { resolve } from 'path';
import { readFileSync, copyFileSync } from 'fs';
import cssInjectedByJsPlugin from 'vite-plugin-css-injected-by-js';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf-8'));
const banner = `/*! LiteCWDComments widget v${pkg.version} */`;

function copyDtsPlugin() {
  return {
    name: 'copy-dts',
    closeBundle() {
      const src = resolve(__dirname, 'src/index.d.ts');
      const dests = [
        resolve(__dirname, 'dist/index.d.ts'),
        resolve(__dirname, 'dist/litecwd.es.d.ts'),
        resolve(__dirname, 'dist/litecwd.umd.d.ts')
      ];
      
      dests.forEach(dest => {
        try {
          copyFileSync(src, dest);
          console.log(`[copy-dts] Copied ${src} to ${dest}`);
        } catch (e) {
          console.error(`[copy-dts] Failed to copy .d.ts file to ${dest}: ${e}`);
        }
      });
    }
  }
}

function copyUmdToLiteCwdPlugin() {
  return {
    name: 'copy-umd-to-litecwd',
    closeBundle() {
      const src = resolve(__dirname, 'dist/litecwd.umd.js');
      const dest = resolve(__dirname, 'dist/litecwd.js');
      try {
        copyFileSync(src, dest);
        console.log(`[copy-umd-to-litecwd] Copied ${src} to ${dest}`);
      } catch (e) {
        console.error(`[copy-umd-to-litecwd] Failed to copy UMD bundle to litecwd.js: ${e}`);
      }
    }
  }
}

export default defineConfig({
	plugins: [cssInjectedByJsPlugin(), copyDtsPlugin(), copyUmdToLiteCwdPlugin()],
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
