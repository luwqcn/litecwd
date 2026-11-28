/**
 * 本地调试用的 Cloudflare 绑定模拟（D1 / KV），不依赖 workerd。
 * 端口与端口上的数据都只用于预览，详见 dev/server.mjs。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA_DIR = path.join(ROOT, 'dev', '.data');
const DB_FILE = path.join(DATA_DIR, 'app.db');
const KV_FILE = path.join(DATA_DIR, 'kv.json');

fs.mkdirSync(DATA_DIR, { recursive: true });

function normalizeParam(v) {
	if (v === undefined) return null;
	if (typeof v === 'boolean') return v ? 1 : 0;
	return v;
}

class Statement {
	constructor(d1, sql, params) {
		this.d1 = d1;
		this.sql = sql;
		this.params = params;
	}

	bind(...params) {
		return new Statement(this.d1, this.sql, params.map(normalizeParam));
	}

	async first(column) {
		const row = this.d1.raw.prepare(this.sql).get(...this.params);
		if (!row) return null;
		return column ? row[column] : { ...row };
	}

	async all() {
		const rows = this.d1.raw.prepare(this.sql).all(...this.params);
		return { results: rows.map((r) => ({ ...r })), success: true, meta: {} };
	}

	async run() {
		const info = this.d1.raw.prepare(this.sql).run(...this.params);
		return {
			success: true,
			results: [],
			meta: { changes: Number(info.changes), last_row_id: Number(info.lastInsertRowid) },
		};
	}
}

class D1 {
	constructor(file) {
		this.raw = new DatabaseSync(file);
		this.raw.exec('PRAGMA journal_mode = WAL;');
	}

	prepare(sql) {
		// D1 接受 "approved" 当字符串，node:sqlite 会当成列名；只在本地预览里对齐
		return new Statement(this, sql.replace(/status = "approved"/g, "status = 'approved'"), []);
	}

	async batch(statements) {
		const out = [];
		for (const statement of statements) out.push(await statement.run());
		return out;
	}

	async exec(sql) {
		this.raw.exec(sql);
		return { count: 0, duration: 0 };
	}
}

function seedComments(d1) {
	const { n } = d1.raw.prepare('SELECT COUNT(*) AS n FROM Comment').get();
	if (n > 0) return;

	const now = Date.now();
	const insert = d1.raw.prepare(
		'INSERT INTO Comment (created, post_slug, post_url, name, email, url, content_text, content_html, status, priority, likes, site_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
	);
	insert.run(now - 600000, '/preview/', 'http://localhost:1226/preview/', '置顶留言', 'pinned@example.com', null, '这条留言被置顶了', '<p>这条留言被置顶了</p>', 'approved', 3, 0, '');
	insert.run(now - 100000, '/preview/', 'http://localhost:1226/preview/', '最新留言', 'new@example.com', null, '这条留言时间更新，但没有置顶', '<p>这条留言时间更新，但没有置顶</p>', 'approved', 1, 0, '');
	insert.run(now - 900000, '/preview/', 'http://localhost:1226/preview/', '更早的留言', 'old@example.com', null, '普通留言', '<p>普通留言</p>', 'approved', 1, 0, '');
}

export function createD1(file = DB_FILE) {
	const d1 = new D1(file);
	const schemaPath = path.join(ROOT, 'schemas', 'comment.sql');
	if (fs.existsSync(schemaPath)) {
		d1.raw.exec(fs.readFileSync(schemaPath, 'utf8'));
	}
	seedComments(d1);
	return d1;
}

class KV {
	constructor(file) {
		this.file = file;
		try {
			this.map = JSON.parse(fs.readFileSync(file, 'utf8'));
		} catch {
			this.map = {};
		}
	}

	flush() {
		fs.writeFileSync(this.file, JSON.stringify(this.map));
	}

	async get(key) {
		const rec = this.map[key];
		if (!rec) return null;
		if (rec.exp && rec.exp < Date.now()) {
			delete this.map[key];
			this.flush();
			return null;
		}
		return rec.value;
	}

	async put(key, value, opts = {}) {
		this.map[key] = {
			value: String(value),
			exp: opts.expirationTtl ? Date.now() + opts.expirationTtl * 1000 : 0,
		};
		this.flush();
	}

	async delete(key) {
		delete this.map[key];
		this.flush();
	}

	async list({ prefix = '' } = {}) {
		const keys = Object.keys(this.map)
			.filter((k) => k.startsWith(prefix))
			.map((name) => ({ name }));
		return { keys, list_complete: true, cursor: '' };
	}
}

export function createEnv(overrides = {}, opts = {}) {
	const db = createD1(opts.dbFile || DB_FILE);
	const kv = new KV(opts.kvFile || KV_FILE);
	if (!kv.map['token:devtoken']) {
		kv.map['token:devtoken'] = { value: JSON.stringify({ ip: '' }), exp: 0 };
		kv.flush();
	}

	return {
		LITECWD_DB: db,
		LITECWD_AUTH_KV: kv,
		ADMIN_NAME: 'dev@example.com',
		ADMIN_PASSWORD: 'devpass',
		ALLOW_ORIGIN: '*',
		MAIL_GATEWAY_URL: '',
		MAIL_GATEWAY_TOKEN: '',
		...overrides,
	};
}

export const PATHS = { ROOT, DATA_DIR, DB_FILE, KV_FILE };
