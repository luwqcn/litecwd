/**
 * API 请求封装
 */

/**
 * 读取响应里的错误信息
 * @param {Response} response
 * @returns {Promise<string>}
 */
async function readErrorMessage(response) {
	let msg = response.statusText;
	try {
		const json = await response.json();
		if (json && json.message) msg = json.message;
	} catch (e) {}
	return msg;
}

/**
 * 创建 API 客户端
 * @param {Object} config - 配置对象
 * @param {string} config.apiBaseUrl - API 基础地址
 * @param {string} config.postSlug - 文章标识符
 * @param {string} config.postTitle - 文章标题（可选）
 * @param {string} config.postUrl - 文章 URL（可选）
 * @returns {Object}
 */
export function createApiClient(config) {
	const baseUrl = config.apiBaseUrl.replace(/\/$/, '');

	/**
	 * 获取留言列表
	 * @param {number} page - 页码
	 * @param {number} limit - 每页数量
	 * @returns {Promise<Object>}
	 */
	async function fetchComments(page = 1, limit = 20) {
		const params = new URLSearchParams({
			post_slug: config.postSlug,
			page: page.toString(),
			limit: limit.toString(),
			nested: 'true',
		});

		if (config.avatarPrefix) {
			params.set('avatar_prefix', config.avatarPrefix);
		}

		if (config.siteId) {
			params.set('site_id', config.siteId);
		}

		const response = await fetch(`${baseUrl}/api/comments?${params}`);
		if (!response.ok) {
			throw new Error(`获取留言失败：${response.status} ${response.statusText}`);
		}
		return response.json();
	}

	/**
	 * 提交留言
	 * @param {Object} data - 留言数据
	 * @param {string} data.name - 昵称
	 * @param {string} data.email - 邮箱
	 * @param {string} data.url - 网址（可选）
	 * @param {string} data.content - 留言内容
	 * @param {number} data.parentId - 父留言 ID（可选，用于回复）
	 * @returns {Promise<Object>}
	 */
	async function submitComment(data) {
		const response = await fetch(`${baseUrl}/api/comments`, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
			},
			body: JSON.stringify({
				post_slug: config.postSlug,
				post_title: config.postTitle,
				post_url: config.postUrl,
				name: data.name,
				email: data.email,
				url: data.url || undefined,
				content: data.content,
				parent_id: data.parentId,
				adminToken: data.adminToken,
				site_id: config.siteId,
			}),
		});

		if (!response.ok) {
			let msg = response.statusText;
			let requireAuth = false;
			try {
				const json = await response.json();
				if (json.message) msg = json.message;
				requireAuth = !!json.requireAuth;
			} catch (e) {}
			const error = new Error(msg);
			error.status = response.status;
			error.requireAuth = requireAuth;
			throw error;
		}
		return response.json();
	}

	async function verifyAdminKey(key) {
		const response = await fetch(`${baseUrl}/api/verify-admin`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ adminToken: key }),
		});
		if (!response.ok) {
			throw new Error(await readErrorMessage(response));
		}
		return response.json();
	}

	async function trackVisit() {
		try {
			const body = {
				postSlug: config.postUrl || config.postSlug,
				postTitle: config.postTitle,
				postUrl: config.postUrl,
			};
			if (config.siteId) {
				body.siteId = config.siteId;
			}
			// keepalive 让请求在页面跳转时也能发完，避免统计丢失
			await fetch(`${baseUrl}/api/analytics/visit`, {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
				},
				body: JSON.stringify(body),
				keepalive: true,
			});
		} catch (e) {}
	}

	async function likeComment(commentId, isLike = true) {
		const id =
			typeof commentId === 'number'
				? commentId
				: typeof commentId === 'string' && commentId.trim()
					? Number.parseInt(commentId.trim(), 10)
					: NaN;
		if (!Number.isFinite(id) || id <= 0) {
			throw new Error('Invalid comment id');
		}
		const method = isLike ? 'POST' : 'DELETE';
		const response = await fetch(`${baseUrl}/api/comments/like`, {
			method,
			headers: {
				'Content-Type': 'application/json',
			},
			body: JSON.stringify({ id }),
		});
		if (!response.ok) {
			throw new Error(await readErrorMessage(response));
		}
		return response.json();
	}

	async function getPagePv() {
		const params = new URLSearchParams({
			post_slug: config.postUrl || config.postSlug,
		});

		if (config.siteId) {
			params.set('site_id', config.siteId);
		}

		const response = await fetch(`${baseUrl}/api/analytics/pv?${params}`);

		if (!response.ok) {
			return { pv: 0, postSlug: config.postSlug };
		}

		return response.json();
	}

	return {
		fetchComments,
		submitComment,
		verifyAdminKey,
		trackVisit,
		likeComment,
		getPagePv,
	};
}
