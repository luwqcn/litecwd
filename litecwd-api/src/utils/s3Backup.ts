import { Bindings } from '../bindings';
import { S3Client } from './s3';
import { isBackupDue } from './backupSchedule';
import {
	loadLastBackupAt,
	loadS3Settings,
	markBackupCompleted,
	type S3Settings,
} from './s3Settings';
import { getConfigs } from '../api/admin/exportConfig';
import { getStatsData } from '../api/admin/exportStats';

export class S3ConfigError extends Error {
	constructor() {
		super('S3 配置不完整，请先配置 S3 信息');
		this.name = 'S3ConfigError';
	}
}

function createClient(settings: S3Settings): S3Client {
	if (!settings.endpoint || !settings.bucket || !settings.accessKeyId || !settings.secretAccessKey) {
		throw new S3ConfigError();
	}
	return new S3Client({
		endpoint: settings.endpoint,
		accessKeyId: settings.accessKeyId,
		secretAccessKey: settings.secretAccessKey,
		bucket: settings.bucket,
		region: settings.region,
	});
}

export async function getS3ClientForEnv(env: Bindings): Promise<S3Client> {
	const settings = await loadS3Settings(env);
	return createClient(settings);
}

export async function createS3Backup(env: Bindings, now: number = Date.now()): Promise<{ file: string; size: number }> {
	const settings = await loadS3Settings(env);
	const s3 = createClient(settings);

	const { results: comments } = await env.LITECWD_DB.prepare('SELECT * FROM Comment ORDER BY priority DESC, created DESC').all();
	const configs = await getConfigs(env);
	const stats = await getStatsData(env);

	const backupData = {
		version: '1.0',
		timestamp: now,
		comments,
		settings: configs,
		page_stats: stats.page_stats,
		page_visit_daily: stats.page_visit_daily,
		likes: stats.likes,
	};

	const jsonString = JSON.stringify(backupData, null, 2);
	const dateStr = new Date(now + 8 * 60 * 60 * 1000).toISOString().split('T')[0];
	const fileName = `litecwd-backup-${dateStr}-${Math.round(now)}.json`;
	const body = new TextEncoder().encode(jsonString);

	await s3.putObject(fileName, body);
	await markBackupCompleted(env, now);

	return { file: fileName, size: body.byteLength };
}

export async function cleanupS3Backups(env: Bindings): Promise<string[]> {
	const settings = await loadS3Settings(env);
	if (settings.backupRetention <= 0) return [];

	const s3 = createClient(settings);
	const files = await s3.listObjects('litecwd-backup-');
	const deleted: string[] = [];

	for (const file of files.slice(settings.backupRetention)) {
		await s3.deleteObject(file.key);
		deleted.push(file.key);
	}

	return deleted;
}

export async function runScheduledBackup(env: Bindings, now: number = Date.now()) {
	const settings = await loadS3Settings(env);
	const lastBackupAt = await loadLastBackupAt(env);

	if (!isBackupDue(settings, now, lastBackupAt)) {
		return { ran: false as const, reason: 'not_due' as const };
	}

	const result = await createS3Backup(env, now);
	try {
		const deleted = await cleanupS3Backups(env);
		return { ran: true as const, ...result, deleted };
	} catch (error) {
		console.error('[s3-backup] cleanup failed', error);
		return { ran: true as const, ...result, deleted: [] as string[] };
	}
}
