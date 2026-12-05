import { Context } from 'hono';
import { Bindings } from '../../bindings';
import { getCravatar } from '../../utils/getAvatar';

const COMMENT_AVATAR_PREFIX_KEY = 'comment_avatar_prefix';
const COMMENT_ADMIN_EMAIL_KEY = 'comment_admin_email';

export const listComments = async (c: Context<{ Bindings: Bindings }>) => {
	const parsedPage = parseInt(c.req.query('page') || '1', 10);
	const page = Number.isFinite(parsedPage) && parsedPage >= 1 ? Math.floor(parsedPage) : 1;
	const limit = 10;
	const offset = (page - 1) * limit;

	const rawSiteId = c.req.query('siteId');
	const siteId = rawSiteId && rawSiteId !== 'default' ? rawSiteId : null;
	const rawStatus = c.req.query('status');
	const status = rawStatus && ['approved', 'pending', 'rejected'].includes(rawStatus) ? rawStatus : null;

	const conditions: string[] = [];
	const params: (string | number)[] = [];

	if (siteId) {
		conditions.push('site_id = ?');
		params.push(siteId);
	}
	if (status) {
		conditions.push('status = ?');
		params.push(status);
	}
	const whereSql = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

	const totalCount = await c.env.LITECWD_DB.prepare(
		`SELECT COUNT(*) as count FROM Comment ${whereSql}`
	)
		.bind(...params)
		.first<{ count: number }>();

	const { results } = await c.env.LITECWD_DB.prepare(
		`SELECT * FROM Comment ${whereSql} ORDER BY priority DESC, created DESC LIMIT ? OFFSET ?`
	)
		.bind(...params, limit, offset)
		.all();

	await c.env.LITECWD_DB.prepare(
		'CREATE TABLE IF NOT EXISTS Settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)'
	).run();
	const [avatarRow, adminEmailRow] = await Promise.all([
		c.env.LITECWD_DB.prepare('SELECT value FROM Settings WHERE key = ?')
			.bind(COMMENT_AVATAR_PREFIX_KEY)
			.first<{ value: string }>(),
		c.env.LITECWD_DB.prepare('SELECT value FROM Settings WHERE key = ?')
			.bind(COMMENT_ADMIN_EMAIL_KEY)
			.first<{ value: string }>()
	]);
	const avatarPrefix = avatarRow?.value || null;
	const adminEmail = adminEmailRow?.value || null;

	const data = await Promise.all(
		results.map(async (row: any) => ({
			id: row.id,
			created: row.created,
			name: row.name,
			email: row.email,
			postSlug: row.post_slug,
			postUrl: row.post_url,
			url: row.url,
			ipAddress: row.ip_address,
			contentText: row.content_text,
			contentHtml: row.content_html,
			status: row.status,
			priority: row.priority,
			likes:
				typeof row.likes === 'number' && Number.isFinite(row.likes) && row.likes >= 0
					? row.likes
					: 0,
			ua: row.ua,
			avatar: await getCravatar(row.email, row.name, avatarPrefix || undefined),
			isAdmin: !!adminEmail && row.email === adminEmail,
			siteId: row.site_id
		}))
	);

	return c.json({
		data,
		pagination: {
			page,
			limit,
			total: Math.ceil(((totalCount?.count as number) || 0) / limit)
		}
	});
};
