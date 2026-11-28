import { Context } from 'hono';
import { Bindings } from '../../bindings';

// 1 是不置顶；大于 1 的数值越大越靠前。一键置顶只升到最低置顶档，
// 保留编辑抽屉里手动设置过的更高权重。
const MIN_PIN_PRIORITY = 2;

export const updateCommentPin = async (c: Context<{ Bindings: Bindings }>) => {
	let body: any;
	try {
		body = await c.req.json();
	} catch {
		return c.json({ message: 'Invalid JSON body' }, 400);
	}

	const rawId = body?.id;
	const id =
		typeof rawId === 'number'
			? rawId
			: typeof rawId === 'string' && rawId.trim()
			? Number.parseInt(rawId.trim(), 10)
			: NaN;

	if (!Number.isFinite(id) || id <= 0) {
		return c.json({ message: 'Missing or invalid id' }, 400);
	}
	if (typeof body?.pinned !== 'boolean') {
		return c.json({ message: 'Missing or invalid pinned' }, 400);
	}

	const existing = await c.env.LITECWD_DB.prepare('SELECT priority FROM Comment WHERE id = ?')
		.bind(id)
		.first<{ priority: number | null }>();

	if (!existing) {
		return c.json({ message: 'Comment not found' }, 404);
	}

	const currentPriority =
		typeof existing.priority === 'number' && Number.isFinite(existing.priority) ? existing.priority : 1;
	const priority = body.pinned ? Math.max(currentPriority, MIN_PIN_PRIORITY) : 1;

	const { success } = await c.env.LITECWD_DB.prepare('UPDATE Comment SET priority = ? WHERE id = ?')
		.bind(priority, id)
		.run();

	if (!success) {
		return c.json({ message: 'Update failed' }, 500);
	}

	return c.json({
		message: `Comment pin updated, id: ${id}, priority: ${priority}.`,
		priority,
	});
};
