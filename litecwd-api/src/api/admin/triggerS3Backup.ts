import { Context } from 'hono';
import { Bindings } from '../../bindings';
import {
	cleanupS3Backups,
	createS3Backup,
	getS3ClientForEnv,
	S3ConfigError,
} from '../../utils/s3Backup';

const BACKUP_KEY_PATTERN = /^litecwd-backup-\d{4}-\d{2}-\d{2}-\d+\.json$/;

function invalidKeyError(c: Context<{ Bindings: Bindings }>) {
	return c.json({ message: '无效的备份文件名' }, 400);
}

export async function triggerS3Backup(c: Context<{ Bindings: Bindings }>) {
	try {
		const result = await createS3Backup(c.env);
		let deleted: string[] = [];
		try {
			deleted = await cleanupS3Backups(c.env);
		} catch (error) {
			console.error('S3 Cleanup Error:', error);
		}

		return c.json({
			message: '备份成功',
			file: result.file,
			deleted,
		});
	} catch (e: any) {
		if (e instanceof S3ConfigError) return c.json({ message: e.message }, 400);
		console.error('S3 Backup Error:', e);
		return c.json({ message: e.message || 'S3 备份失败' }, 500);
	}
}

export async function listS3Backups(c: Context<{ Bindings: Bindings }>) {
	try {
		const s3 = await getS3ClientForEnv(c.env);
		const files = await s3.listObjects('litecwd-backup-');
		return c.json({ files });
	} catch (e: any) {
		if (e instanceof S3ConfigError) return c.json({ message: e.message }, 400);
		console.error('S3 List Backups Error:', e);
		return c.json({ message: e.message || '获取备份列表失败' }, 500);
	}
}

export async function deleteS3BackupHandler(c: Context<{ Bindings: Bindings }>) {
	try {
		const key = c.req.query('key');
		if (!key || !BACKUP_KEY_PATTERN.test(key)) return invalidKeyError(c);

		const s3 = await getS3ClientForEnv(c.env);
		await s3.deleteObject(key);
		return c.json({ message: '删除成功' });
	} catch (e: any) {
		if (e instanceof S3ConfigError) return c.json({ message: e.message }, 400);
		console.error('S3 Delete Backup Error:', e);
		return c.json({ message: e.message || '删除备份失败' }, 500);
	}
}

export async function downloadS3BackupHandler(c: Context<{ Bindings: Bindings }>) {
	try {
		const key = c.req.query('key');
		if (!key || !BACKUP_KEY_PATTERN.test(key)) return invalidKeyError(c);

		const s3 = await getS3ClientForEnv(c.env);
		const s3Response = await s3.getObject(key);
		const body = await s3Response.arrayBuffer();

		c.header('Content-Type', 'application/json');
		c.header('Content-Disposition', `attachment; filename="${key}"`);
		c.header('Content-Length', String(body.byteLength));

		return c.body(body);
	} catch (e: any) {
		if (e instanceof S3ConfigError) return c.json({ message: e.message }, 400);
		console.error('S3 Download Backup Error:', e);
		return c.json({ message: e.message || '下载备份失败' }, 500);
	}
}
