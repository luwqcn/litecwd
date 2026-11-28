/**
 * Workers 里的 crypto.subtle.digest('MD5') 在 Node 的 WebCrypto 里不支持。
 * 本地预览时补一个 MD5 实现，只用于 dev/server.mjs 与 dev/test.mjs。
 */
import { createHash } from 'node:crypto';

const subtle = globalThis.crypto.subtle;
const originalDigest = subtle.digest.bind(subtle);

Object.defineProperty(subtle, 'digest', {
	configurable: true,
	value: async (algorithm, data) => {
		const name = typeof algorithm === 'string' ? algorithm : algorithm?.name || '';
		if (name.toUpperCase() === 'MD5') {
			return createHash('md5').update(Buffer.from(data)).digest();
		}
		return originalDigest(algorithm, data);
	},
});
