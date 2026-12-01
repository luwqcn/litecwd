import { Bindings } from '../bindings';
import { getNextBackupAt } from './backupSchedule';

const S3_CONFIG_KEY = 's3_config';
const S3_LAST_BACKUP_KEY = 's3_backup_last_at';

export const BACKUP_FREQUENCIES = ['hour', 'halfDay', 'day', 'week', 'month'] as const;
export type BackupFrequency = (typeof BACKUP_FREQUENCIES)[number];

export interface S3Settings {
	endpoint: string;
	accessKeyId: string;
	secretAccessKey: string;
	bucket: string;
	region: string;
	autoBackupEnabled: boolean;
	backupFrequency: BackupFrequency;
	backupHour: number;
	backupWeekday: number;
	backupMonthDay: number;
	backupRetention: number;
}

export interface S3SettingsView extends S3Settings {
	lastBackupAt: number | null;
	nextBackupAt: number | null;
}

const defaults: S3Settings = {
	endpoint: '',
	accessKeyId: '',
	secretAccessKey: '',
	bucket: '',
	region: 'auto',
	autoBackupEnabled: false,
	backupFrequency: 'day',
	backupHour: 2,
	backupWeekday: 1,
	backupMonthDay: 1,
	backupRetention: 7,
};

function clampInt(value: unknown, fallback: number, min: number, max: number): number {
	const parsed = typeof value === 'number' ? value : Number(value);
	if (!Number.isFinite(parsed)) return fallback;
	return Math.min(max, Math.max(min, Math.round(parsed)));
}

export function normalizeS3Settings(raw: Partial<S3Settings> | null | undefined): S3Settings {
	const source = raw ?? {};
	const frequency = BACKUP_FREQUENCIES.includes(source.backupFrequency as BackupFrequency)
		? (source.backupFrequency as BackupFrequency)
		: defaults.backupFrequency;

	return {
		endpoint: typeof source.endpoint === 'string' ? source.endpoint.trim() : '',
		accessKeyId: typeof source.accessKeyId === 'string' ? source.accessKeyId.trim() : '',
		secretAccessKey: typeof source.secretAccessKey === 'string' ? source.secretAccessKey.trim() : '',
		bucket: typeof source.bucket === 'string' ? source.bucket.trim() : '',
		region: typeof source.region === 'string' && source.region.trim() ? source.region.trim() : 'auto',
		autoBackupEnabled: typeof source.autoBackupEnabled === 'boolean' ? source.autoBackupEnabled : false,
		backupFrequency: frequency,
		backupHour: clampInt(source.backupHour, defaults.backupHour, 0, 23),
		backupWeekday: clampInt(source.backupWeekday, defaults.backupWeekday, 1, 7),
		backupMonthDay: clampInt(source.backupMonthDay, defaults.backupMonthDay, 1, 31),
		backupRetention: clampInt(source.backupRetention, defaults.backupRetention, 0, 100),
	};
}

async function ensureSettingsTable(env: Bindings): Promise<void> {
	await env.LITECWD_DB.prepare('CREATE TABLE IF NOT EXISTS Settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)').run();
}

export async function loadS3Settings(env: Bindings): Promise<S3Settings> {
	await ensureSettingsTable(env);
	const row = await env.LITECWD_DB.prepare('SELECT value FROM Settings WHERE key = ?')
		.bind(S3_CONFIG_KEY)
		.first<{ value: string }>();

	if (!row || !row.value) return { ...defaults };

	try {
		return normalizeS3Settings(JSON.parse(row.value));
	} catch {
		return { ...defaults };
	}
}

export async function saveS3Settings(env: Bindings, settings: Partial<S3Settings>): Promise<S3Settings> {
	await ensureSettingsTable(env);
	const current = await loadS3Settings(env);
	const next = normalizeS3Settings({ ...current, ...settings });
	await env.LITECWD_DB.prepare('REPLACE INTO Settings (key, value) VALUES (?, ?)')
		.bind(S3_CONFIG_KEY, JSON.stringify(next))
		.run();
	return next;
}

export async function loadLastBackupAt(env: Bindings): Promise<number | null> {
	await ensureSettingsTable(env);
	const row = await env.LITECWD_DB.prepare('SELECT value FROM Settings WHERE key = ?')
		.bind(S3_LAST_BACKUP_KEY)
		.first<{ value: string }>();
	const value = row?.value ? Number(row.value) : NaN;
	return Number.isFinite(value) && value > 0 ? value : null;
}

export async function markBackupCompleted(env: Bindings, timestamp: number): Promise<void> {
	await ensureSettingsTable(env);
	await env.LITECWD_DB.prepare('REPLACE INTO Settings (key, value) VALUES (?, ?)')
		.bind(S3_LAST_BACKUP_KEY, String(Math.round(timestamp)))
		.run();
}

export async function loadS3SettingsView(env: Bindings, now: number = Date.now()): Promise<S3SettingsView> {
	const settings = await loadS3Settings(env);
	const lastBackupAt = await loadLastBackupAt(env);
	return {
		...settings,
		lastBackupAt,
		nextBackupAt: getNextBackupAt(settings, now),
	};
}
