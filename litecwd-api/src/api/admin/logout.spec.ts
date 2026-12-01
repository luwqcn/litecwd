import { describe, expect, it, vi } from 'vitest';
import { adminLogout } from './logout';

function createMockContext(authHeader?: string) {
	const deleted: string[] = [];
	const context = {
		req: {
			header: vi.fn((name: string) =>
				name === 'Authorization' ? authHeader : undefined
			),
		},
		env: {
			LITECWD_AUTH_KV: {
				delete: vi.fn(async (key: string) => {
					deleted.push(key);
				}),
			},
		},
		json: vi.fn((payload: unknown) => ({ payload })),
	} as any;
	return { context, deleted };
}

describe('adminLogout', () => {
	it('撤销 KV 里的服务端会话', async () => {
		const { context, deleted } = createMockContext('Bearer abc123');
		await adminLogout(context);
		expect(deleted).toEqual(['token:abc123']);
		expect(context.json).toHaveBeenCalledWith({ message: '已退出登录' });
	});

	it('没有 token 时不触碰 KV，也返回成功', async () => {
		const { context, deleted } = createMockContext();
		await adminLogout(context);
		expect(deleted).toEqual([]);
	});
});
