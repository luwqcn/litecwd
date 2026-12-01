import { Context } from 'hono';
import { Bindings } from '../../bindings';
import { loadS3SettingsView, saveS3Settings } from '../../utils/s3Settings';

export async function getS3Settings(c: Context<{ Bindings: Bindings }>) {
	try {
		const settings = await loadS3SettingsView(c.env);
		return c.json(settings);
	} catch (e: any) {
		return c.json({ message: e.message || '加载 S3 配置失败' }, 500);
	}
}

export async function updateS3Settings(c: Context<{ Bindings: Bindings }>) {
	try {
		const body = await c.req.json();
		await saveS3Settings(c.env, body);

		return c.json({ message: '保存成功' });
	} catch (e: any) {
		return c.json({ message: e.message || '保存失败' }, 500);
	}
}
