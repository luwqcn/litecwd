import { describe, expect, it, vi } from 'vitest';
import { listComments } from './listComments';

describe('listComments', () => {
	it('sorts pinned comments before newer unpinned ones', async () => {
		const executedSql: string[] = [];
		const db = {
			prepare(query: string) {
				const statement = {
					bind() {
						return statement;
					},
					async first() {
						return { count: 0 };
					},
					async all() {
						executedSql.push(query);
						return { results: [] };
					},
					async run() {
						return { success: true };
					},
				};
				return statement;
			},
		};
		const context = {
			req: { query: (key: string) => (key === 'page' ? '1' : undefined) },
			env: { LITECWD_DB: db },
			json: vi.fn((payload, status) => ({ payload, status })),
		} as any;

		await listComments(context);

		expect(executedSql.some((query) => query.includes('ORDER BY priority DESC, created DESC'))).toBe(true);
	});
});
