import { Context } from 'hono';
import { Bindings } from '../../bindings';

// 撤销服务端会话：前端仅删本地 token 时，被截获的 token 仍能用到 48h TTL 到期
export async function adminLogout(c: Context<{ Bindings: Bindings }>) {
	const token = c.req.header('Authorization')?.replace('Bearer ', '').trim();
	if (token) {
		await c.env.LITECWD_AUTH_KV.delete(`token:${token}`);
	}
	return c.json({ message: '已退出登录' });
}
