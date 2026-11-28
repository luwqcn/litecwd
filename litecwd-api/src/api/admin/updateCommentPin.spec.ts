import { describe, expect, it, vi } from 'vitest';
import { updateCommentPin } from './updateCommentPin';

function createMockContext(body: unknown, priority: number | null = 1) {
	const statements: Array<{ sql: string; args: unknown[] }> = [];
	const db = {
		prepare(sql: string) {
			const statement: any = {
				bind(...args: unknown[]) {
					statements.push({ sql, args });
					return statement;
				},
				async first() {
					return priority === null ? null : { priority };
				},
				async run() {
					return { success: true };
				},
			};
			return statement;
		},
	};
	const context = {
		req: { json: vi.fn().mockResolvedValue(body) },
		env: { LITECWD_DB: db },
		json: vi.fn((payload, status) => ({ payload, status })),
	} as any;

	return { context, statements };
}

function findUpdate(statements: Array<{ sql: string; args: unknown[] }>) {
	return statements.find((statement) => statement.sql.startsWith('UPDATE Comment SET priority'));
}

describe('updateCommentPin', () => {
	it('pins an unpinned comment at the minimum priority', async () => {
		const { context, statements } = createMockContext({ id: 7, pinned: true });

		await updateCommentPin(context);

		expect(findUpdate(statements)?.args).toEqual([2, 7]);
	});

	it('keeps a higher manually assigned priority when pinning', async () => {
		const { context, statements } = createMockContext({ id: 7, pinned: true }, 9);

		await updateCommentPin(context);

		expect(findUpdate(statements)?.args).toEqual([9, 7]);
	});

	it('unpins by resetting priority to 1', async () => {
		const { context, statements } = createMockContext({ id: 7, pinned: false }, 5);

		await updateCommentPin(context);

		expect(findUpdate(statements)?.args).toEqual([1, 7]);
	});

	it('rejects an invalid id or a non-boolean pinned flag', async () => {
		const invalidId = createMockContext({ id: 0, pinned: true });
		await updateCommentPin(invalidId.context);
		expect(invalidId.context.json).toHaveBeenCalledWith(expect.objectContaining({ message: 'Missing or invalid id' }), 400);

		const invalidFlag = createMockContext({ id: 7, pinned: 'yes' });
		await updateCommentPin(invalidFlag.context);
		expect(invalidFlag.context.json).toHaveBeenCalledWith(expect.objectContaining({ message: 'Missing or invalid pinned' }), 400);
		expect(findUpdate(invalidFlag.statements)).toBeUndefined();
	});

	it('returns 404 when the comment does not exist', async () => {
		const { context } = createMockContext({ id: 7, pinned: true }, null);

		await updateCommentPin(context);

		expect(context.json).toHaveBeenCalledWith(expect.objectContaining({ message: 'Comment not found' }), 404);
	});
});
