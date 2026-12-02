/**
 * 转义 HTML 属性值。
 *
 * @param {string} value - 待转义文本
 * @returns {string}
 */
function escapeAttribute(value) {
	return String(value)
		.replace(/&/g, '&amp;')
		.replace(/"/g, '&quot;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;');
}

/**
 * 清理表情包名称和图标名称，避免 JSON 注入路径控制字符。
 *
 * @param {string} value - 表情包或图标名称
 * @returns {string}
 */
function sanitizePathPart(value) {
	return String(value || '')
		.trim()
		.replace(/[^a-zA-Z0-9_-]/g, '');
}

/**
 * 拼接图片表情地址。
 *
 * @param {Object} group - 表情分组
 * @param {Object} item - 表情项
 * @returns {string}
 */
function resolveImageUrl(group, item) {
	if (typeof item.url === 'string' && item.url.trim()) {
		return item.url.trim();
	}

	const packName = sanitizePathPart(group.name);
	const iconName = sanitizePathPart(item.icon);
	const fileName = iconName.endsWith('.png') ? iconName : `${iconName}.png`;
	const baseUrl = typeof group.baseUrl === 'string' && group.baseUrl.trim()
		? group.baseUrl.trim().replace(/\/$/, '')
		: `/emotion/${packName}`;

	return `${baseUrl}/${fileName}`;
}

/**
 * 解析 OwO 风格表情 JSON。
 *
 * @param {Object} emotionJson - 表情 JSON 对象
 * @returns {Array<{name: string, type: string, items: Array}>}
 */
export function parseEmotionGroups(emotionJson) {
	if (!emotionJson) {
		return [];
	}

	if (typeof emotionJson !== 'object' || Array.isArray(emotionJson)) {
		return [];
	}

	return Object.entries(emotionJson)
		.map(([groupName, group]) => {
			if (!group || typeof group !== 'object' || !Array.isArray(group.container)) {
				return null;
			}

			const type = group.type === 'image' ? 'image' : 'emoticon';
			const items = group.container
				.map((item) => {
					if (!item || typeof item !== 'object' || typeof item.icon !== 'string') {
						return null;
					}

					const label = typeof item.text === 'string' && item.text ? item.text : item.icon;
					if (type === 'image') {
						const url = resolveImageUrl(group, item);
						return {
							type,
							icon: item.icon,
							label,
							url,
							insertValue: `<img class="tk-owo-emotion" src="${escapeAttribute(url)}" alt="${escapeAttribute(label)}" title="${escapeAttribute(label)}" />`,
						};
					}

					return {
						type,
						icon: item.icon,
						label,
						insertValue: item.icon,
					};
				})
				.filter(Boolean);

			if (!items.length) {
				return null;
			}

			return {
				name: groupName,
				type,
				items,
			};
		})
		.filter(Boolean);
}

/**
 * 从 JSON 文件链接加载并解析表情分组。
 *
 * @param {string|Object} emotionJsonUrl - 表情 JSON 文件链接；对象仅用于兼容直接传入已解析数据
 * @param {Function} fetchImpl - fetch 实现，测试时可注入
 * @returns {Promise<Array<{name: string, type: string, items: Array}>>}
 */
export async function loadEmotionGroups(emotionJsonUrl, fetchImpl = globalThis.fetch) {
	if (!emotionJsonUrl) {
		return [];
	}

	if (typeof emotionJsonUrl === 'object') {
		return parseEmotionGroups(emotionJsonUrl);
	}

	if (typeof emotionJsonUrl !== 'string' || !emotionJsonUrl.trim() || typeof fetchImpl !== 'function') {
		return [];
	}

	try {
		const response = await fetchImpl(emotionJsonUrl.trim(), { credentials: 'same-origin' });
		if (!response || !response.ok || typeof response.json !== 'function') {
			return [];
		}
		return parseEmotionGroups(await response.json());
	} catch {
		return [];
	}
}

/**
 * 在文本框光标位置插入内容。
 *
 * @param {HTMLTextAreaElement|Object} textarea - 文本框
 * @param {string} value - 插入内容
 * @returns {string}
 */
export function insertTextAtCursor(textarea, value) {
	const start = typeof textarea.selectionStart === 'number' ? textarea.selectionStart : textarea.value.length;
	const end = typeof textarea.selectionEnd === 'number' ? textarea.selectionEnd : textarea.value.length;
	const nextValue = `${textarea.value.slice(0, start)}${value}${textarea.value.slice(end)}`;
	const nextCaret = start + value.length;

	textarea.value = nextValue;
	if (typeof textarea.setSelectionRange === 'function') {
		textarea.setSelectionRange(nextCaret, nextCaret);
	}

	return nextValue;
}

/** 光标插入的图片表情标签；只认 class 里带 tk-owo-emotion 的 img */
const EMOTION_TAG_RE = /<img\b[^>]*\bclass\s*=\s*"[^"]*\btk-owo-emotion\b[^"]*"[^>]*>/gi;

function escapeHtmlText(text) {
	return String(text)
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;');
}

function escapeHtmlAttribute(text) {
	return String(text)
		.replace(/"/g, '&quot;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;');
}

/**
 * 把文本框内容渲染成可视化 HTML。
 *
 * 文本框存的是 `<img class="tk-owo-emotion" ...>` 源码，直接显示就是一串
 * HTML。这里把文本转义、把表情标签还原成图片，供下层镜像层显示，
 * 输入框本身只留光标和选区。
 *
 * @param {string} text - 文本框原始内容
 * @returns {string} 可用于 innerHTML 的 HTML
 */
export function renderEmotionPreview(text) {
	const source = text == null ? '' : String(text);
	let html = '';
	let cursor = 0;

	EMOTION_TAG_RE.lastIndex = 0;
	let match = EMOTION_TAG_RE.exec(source);
	while (match) {
		html += escapeHtmlText(source.slice(cursor, match.index));

		const tag = match[0];
		const srcMatch = /\bsrc\s*=\s*"([^"]*)"/i.exec(tag);
		const altMatch = /\balt\s*=\s*"([^"]*)"/i.exec(tag);
		if (srcMatch) {
			html += `<img class="litecwd-preview-emotion" src="${escapeHtmlAttribute(srcMatch[1])}"`
				+ ` alt="${escapeHtmlAttribute(altMatch ? altMatch[1] : '')}">`;
		} else {
			html += escapeHtmlText(tag);
		}

		cursor = match.index + tag.length;
		match = EMOTION_TAG_RE.exec(source);
	}
	html += escapeHtmlText(source.slice(cursor));

	// 末尾补零宽字符：pre-wrap 下结尾的换行不占行高，光标会掉到下一行
	return html ? `${html}\u200b` : '';
}

/**
 * 用文本框当前值刷新同组的镜像层。
 *
 * @param {HTMLTextAreaElement|null} textarea - 文本框
 */
export function syncEmotionPreview(textarea) {
	if (!textarea || typeof textarea.closest !== 'function') {
		return;
	}

	const wrap = textarea.closest('.litecwd-textarea-wrap');
	const mirror = wrap && wrap.querySelector('.litecwd-textarea-mirror');
	if (!mirror) {
		return;
	}

	mirror.innerHTML = renderEmotionPreview(textarea.value);
	// 文本框滚动时镜像跟着走，否则多行内容会错位
	const offset = textarea.scrollTop || 0;
	mirror.scrollTop = offset;
	if (mirror.scrollTop !== offset) {
		mirror.style.transform = `translateY(${-offset}px)`;
	} else {
		mirror.style.transform = '';
	}
}
