/**
 * 纯 Node 本地服务器：直接调用 worker.fetch，不需要 workerd / wrangler dev。
 * 先执行：npx esbuild src/index.ts --bundle --format=esm --platform=node --outfile=dev/worker.mjs
 */
import './crypto-shim.mjs';
import http from 'node:http';
import { createEnv, PATHS } from './env.mjs';
import worker from './worker.mjs';

const PORT = Number(process.env.PORT || 8787);
const env = createEnv();
const ctx = { waitUntil() {}, passThroughOnException() {} };

function readBody(req, limit = 8 * 1024 * 1024) {
	return new Promise((resolve, reject) => {
		const chunks = [];
		let size = 0;
		req.on('data', (c) => {
			size += c.length;
			if (size > limit) {
				reject(new Error('body too large'));
				req.destroy();
				return;
			}
			chunks.push(c);
		});
		req.on('end', () => resolve(Buffer.concat(chunks)));
		req.on('error', reject);
	});
}

const server = http.createServer(async (req, res) => {
	const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
	const method = req.method.toUpperCase();

	try {
		const body = method === 'GET' || method === 'HEAD' ? undefined : await readBody(req);
		const request = new Request(url.toString(), { method, headers: req.headers, body });
		const response = await worker.fetch(request, env, ctx);

		const outHeaders = {};
		response.headers.forEach((v, k) => {
			if (k === 'content-encoding' || k === 'transfer-encoding') return;
			outHeaders[k] = v;
		});
		res.writeHead(response.status, outHeaders);

		if (method === 'HEAD' || !response.body) {
			res.end();
			return;
		}
		res.end(Buffer.from(await response.arrayBuffer()));
	} catch (err) {
		console.error(err);
		res.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' });
		res.end('dev server error: ' + (err && err.message));
	}
});

function start(port, left = 20) {
	server.removeAllListeners('listening');
	const onError = (err) => {
		if (err.code === 'EADDRINUSE' && left > 0) return start(port + 1, left - 1);
		console.error(err);
		process.exit(1);
	};
	server.once('error', onError);
	server.listen(port, () => {
		server.removeListener('error', onError);
		console.log(`\n  litecwd API  http://localhost:${port}/\n  数据目录      ${PATHS.DATA_DIR}\n  dev token     devtoken\n`);
	});
}

start(PORT);
