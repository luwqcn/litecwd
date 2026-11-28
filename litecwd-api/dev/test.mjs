/**
 * 本地端到端自检：直接调 worker.fetch，验证置顶接口与两种列表的排序。
 * 运行：node dev/test.mjs
 */
import './crypto-shim.mjs';
import assert from 'node:assert/strict';
import { createEnv } from './env.mjs';
import worker from './worker.mjs';

const env = createEnv();
const ctx = { waitUntil() {}, passThroughOnException() {} };

async function call(path, { method = 'GET', body, token = 'devtoken' } = {}) {
	const headers = {};
	if (token) headers.Authorization = `Bearer ${token}`;
	if (body !== undefined) headers['Content-Type'] = 'application/json';
	const request = new Request(`http://localhost${path}`, {
		method,
		headers,
		body: body === undefined ? undefined : JSON.stringify(body),
	});
	const response = await worker.fetch(request, env, ctx);
	const data = await response.json().catch(() => null);
	return { status: response.status, data };
}

function names(list) {
	return list.map((item) => item.name).join(' > ');
}

// 先把种子数据复位，保证反复运行结果一致
await call('/admin/comments/pin', { method: 'PUT', body: { id: 1, pinned: true } });
await call('/admin/comments/pin', { method: 'PUT', body: { id: 2, pinned: false } });
await call('/admin/comments/pin', { method: 'PUT', body: { id: 3, pinned: false } });

const before = await call('/admin/comments/list?page=1');
assert.equal(before.status, 200);
assert.equal(names(before.data.data), '置顶留言 > 最新留言 > 更早的留言');

const pin = await call('/admin/comments/pin', { method: 'PUT', body: { id: 3, pinned: true } });
assert.equal(pin.status, 200);
assert.equal(pin.data.priority, 2);

const afterPin = await call('/admin/comments/list?page=1');
assert.equal(names(afterPin.data.data), '置顶留言 > 更早的留言 > 最新留言');
assert.equal(afterPin.data.data.find((item) => item.name === '更早的留言').priority, 2);

const unpin = await call('/admin/comments/pin', { method: 'PUT', body: { id: 1, pinned: false } });
assert.equal(unpin.status, 200);
assert.equal(unpin.data.priority, 1);

const afterUnpin = await call('/admin/comments/list?page=1');
assert.equal(names(afterUnpin.data.data), '更早的留言 > 最新留言 > 置顶留言');

const invalid = await call('/admin/comments/pin', { method: 'PUT', body: { id: 3, pinned: 'yes' } });
assert.equal(invalid.status, 400);
const missing = await call('/admin/comments/pin', { method: 'PUT', body: { id: 999, pinned: true } });
assert.equal(missing.status, 404);
const unauthorized = await call('/admin/comments/list?page=1', { token: '' });
assert.equal(unauthorized.status, 401);

const publicList = await call('/api/comments?post_slug=/preview/&limit=10', { token: '' });
assert.equal(publicList.status, 200);
assert.equal(names(publicList.data.data), '更早的留言 > 最新留言 > 置顶留言');

console.log('OK 置顶/取消置顶、鉴权、管理列表与公开列表排序均通过');
