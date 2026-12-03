import type { Context } from 'hono';
import type { Bindings } from '../../bindings';

/**
 * 站点管理：总览、改名、清空。
 *
 * 站点在数据模型里**不是实体**——它只是 Comment / Likes / page_stats /
 * page_visit_daily 四张表里的一个 `site_id` 字符串。所以这里没有「新建站点」，
 * 也没有真正的「注销」：列表是聚合出来的，改名是把四张表的字符串一起搬走，
 * 清空是把四张表里该站点的行删掉。页面若继续用旧 id 发请求，那个站点会重新出现。
 */

type SiteCounters = {
	id: string;
	total: number;
	approved: number;
	pending: number;
	rejected: number;
	lastComment: number | null;
	pages: number;
	pv: number;
	likes: number;
	visits: number;
	lastVisit: number | null;
};

type CountRow = {
	site_id: string | null;
	total: number;
	approved: number;
	pending: number;
	rejected: number;
	last_comment: number | null;
};

const SCALAR_TABLES = ['Comment', 'Likes', 'page_stats', 'page_visit_daily'];

const normalizeId = (value: string | null | undefined) => (value || '').trim();

/**
 * 展示用的站点键：空字符串和字面量 `default` 在后台其它地方都当「默认站点」，
 * 这里也归成一个，否则列表上会出现两行 default（历史数据里两种都可能有）。
 */
const siteKey = (value: string | null | undefined) => {
	const id = normalizeId(value);
	return id === '' ? 'default' : id;
};

/** 改「默认站点」时，'' 和 'default' 两种写法都要搬走。 */
const sourceKeys = (id: string) => (id === 'default' ? ['', 'default'] : [normalizeId(id)]);

const READONLY_SQL = {
	comments: `SELECT site_id,
			COUNT(*) AS total,
			SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) AS approved,
			SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending,
			SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) AS rejected,
			MAX(created) AS last_comment
		FROM Comment
		GROUP BY site_id`,
	likes: 'SELECT site_id, COUNT(*) AS likes FROM Likes GROUP BY site_id',
	pages: `SELECT site_id, COUNT(*) AS pages, COALESCE(SUM(pv), 0) AS pv, MAX(last_visit_at) AS last_visit
		FROM page_stats
		GROUP BY site_id`,
	visits: `SELECT site_id, COALESCE(SUM(count), 0) AS visits, MAX(updated_at) AS last_visit
		FROM page_visit_daily
		GROUP BY site_id`
};

/** 表可能还不存在（Likes / page_visit_daily 按需建），查询失败就当没有。 */
async function safeAll<T>(db: D1Database, sql: string): Promise<T[]> {
	try {
		const { results } = await db.prepare(sql).all<T>();
		return (results || []) as T[];
	} catch {
		return [];
	}
}

/** 实际存在的表，改名/清空只对这些表发语句。 */
async function existingTables(db: D1Database): Promise<string[]> {
	const { results } = await db
		.prepare(`SELECT name FROM sqlite_master WHERE type = 'table' AND name IN (?, ?, ?, ?)`)
		.bind(...SCALAR_TABLES)
		.all<{ name: string }>();
	return (results || []).map((row) => row.name);
}

const hasRows = async (db: D1Database, table: string, siteId: string) => {
	const row = await db
		.prepare(`SELECT COUNT(*) AS c FROM ${table} WHERE site_id = ?`)
		.bind(siteId)
		.first<{ c: number }>();
	return (row?.c || 0) > 0;
};

export const listSites = async (c: Context<{ Bindings: Bindings }>) => {
	try {
		const db = c.env.LITECWD_DB;
		const map = new Map<string, SiteCounters>();

		const ensure = (id: string) => {
			let item = map.get(id);
			if (!item) {
				item = {
					id,
					total: 0,
					approved: 0,
					pending: 0,
					rejected: 0,
					lastComment: null,
					pages: 0,
					pv: 0,
					likes: 0,
					visits: 0,
					lastVisit: null
				};
				map.set(id, item);
			}
			return item;
		};

		const commentRows = await safeAll<CountRow>(db, READONLY_SQL.comments);
		for (const row of commentRows) {
			const item = ensure(siteKey(row.site_id));
			item.total += Number(row.total) || 0;
			item.approved += Number(row.approved) || 0;
			item.pending += Number(row.pending) || 0;
			item.rejected += Number(row.rejected) || 0;
			if (row.last_comment) item.lastComment = Number(row.last_comment);
		}

		const likeRows = await safeAll<{ site_id: string | null; likes: number }>(db, READONLY_SQL.likes);
		for (const row of likeRows) {
			ensure(siteKey(row.site_id)).likes += Number(row.likes) || 0;
		}

		const pageRows = await safeAll<{
			site_id: string | null;
			pages: number;
			pv: number;
			last_visit: number | null;
		}>(db, READONLY_SQL.pages);
		for (const row of pageRows) {
			const item = ensure(siteKey(row.site_id));
			item.pages += Number(row.pages) || 0;
			item.pv += Number(row.pv) || 0;
			if (row.last_visit) item.lastVisit = Number(row.last_visit);
		}

		const visitRows = await safeAll<{
			site_id: string | null;
			visits: number;
			last_visit: number | null;
		}>(db, READONLY_SQL.visits);
		for (const row of visitRows) {
			const item = ensure(siteKey(row.site_id));
			item.visits += Number(row.visits) || 0;
			if (row.last_visit) {
				const ts = Number(row.last_visit);
				if (!item.lastVisit || ts > item.lastVisit) item.lastVisit = ts;
			}
		}

		const sites = Array.from(map.values()).sort((a, b) => {
			if (a.id === 'default') return -1;
			if (b.id === 'default') return 1;
			return b.total - a.total || a.id.localeCompare(b.id);
		});

		return c.json({ sites });
	} catch (e: any) {
		return c.json({ message: e.message || '获取站点列表失败' }, 500);
	}
};

export const renameSite = async (c: Context<{ Bindings: Bindings }>) => {
	try {
		const body = await c.req.json().catch(() => ({}));
		const from = normalizeId(body?.from) || 'default';
		const to = normalizeId(body?.to);

		if (!to) {
			return c.json({ message: '新站点名不能为空' }, 400);
		}
		if (to.length > 64) {
			return c.json({ message: '站点名最多 64 个字符' }, 400);
		}
		if (to === from) {
			return c.json({ message: '新站点名与原名称相同' }, 400);
		}
		if (to === 'default') {
			return c.json({ message: 'default 是保留名，请换一个' }, 400);
		}

		const db = c.env.LITECWD_DB;
		const tables = await existingTables(db);
		if (!tables.length) {
			return c.json({ message: '当前没有任何数据表' }, 404);
		}

		// 目标名已有数据就拒绝：合并要把评论树、点赞唯一键、页面 PV 各自去重，
		// 属于另一件事，硬合并容易把数据搅乱。
		for (const table of tables) {
			if (await hasRows(db, table, to)) {
				return c.json({ message: '目标站点名已有数据，请换一个名称' }, 409);
			}
		}

		const fromKeys = sourceKeys(from);
		const placeholders = fromKeys.map(() => '?').join(', ');
		const statements = tables.map((table) =>
			db
				.prepare(`UPDATE ${table} SET site_id = ? WHERE site_id IN (${placeholders})`)
				.bind(to, ...fromKeys)
		);
		await db.batch(statements);

		return c.json({ message: '已改名', from, to });
	} catch (e: any) {
		return c.json({ message: e.message || '改名失败' }, 500);
	}
};

export const purgeSite = async (c: Context<{ Bindings: Bindings }>) => {
	try {
		const id = normalizeId(c.req.query('id'));
		if (!id) {
			return c.json({ message: '缺少站点名' }, 400);
		}
		if (id === 'default') {
			return c.json({ message: 'default 站点不能清空，它的数据就是没填 siteId 的那些' }, 400);
		}

		const db = c.env.LITECWD_DB;
		const tables = await existingTables(db);
		if (!tables.length) {
			return c.json({ message: '当前没有任何数据表' }, 404);
		}

		const statements = tables.map((table) =>
			db.prepare(`DELETE FROM ${table} WHERE site_id = ?`).bind(id)
		);
		await db.batch(statements);

		return c.json({ message: '已清空该站点的数据', id });
	} catch (e: any) {
		return c.json({ message: e.message || '清空失败' }, 500);
	}
};
