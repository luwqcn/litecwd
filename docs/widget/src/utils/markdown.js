/**
 * emoji 短代码替换
 *
 * 体积考虑：
 * - marked / DOMPurify 原本只用于评论表单的「预览」功能，现已移除预览，
 *   这两个依赖也一并摘除，前端不再做 Markdown 渲染（后端已在服务端用
 *   marked + xss 渲染并净化，返回 contentHtml）。
 * - node-emoji 会连带一份 250KB+ 的 emoji 数据表，而它只负责把 `:smile:` 这类
 *   短代码转成 😄。留言框自带表情选择器，插入的本就是真 emoji，短代码场景很边缘。
 *   因此这里只内置一张常用短代码小表做兜底，不打包完整数据集。
 */

/**
 * 常用 emoji 短代码兜底表。覆盖 GitHub 风格里最常见的那些；
 * 未命中的短代码原样保留，不会破坏原文。
 */
const EMOJI_MAP = {
	smile: '😄',
	smiley: '😃',
	grin: '😁',
	joy: '😂',
	rofl: '🤣',
	sweat_smile: '😅',
	laughing: '😆',
	wink: '😉',
	blush: '😊',
	innocent: '😇',
	heart_eyes: '😍',
	kissing_heart: '😘',
	yum: '😋',
	stuck_out_tongue: '😛',
	thinking: '🤔',
	neutral_face: '😐',
	no_mouth: '😶',
	smirk: '😏',
	unamused: '😒',
	roll_eyes: '🙄',
	flushed: '😳',
	worried: '😟',
	cry: '😢',
	sob: '😭',
	angry: '😠',
	rage: '😡',
	scream: '😱',
	confused: '😕',
	sweat: '😓',
	thumbsup: '👍',
	thumbsdown: '👎',
	ok_hand: '👌',
	clap: '👏',
	pray: '🙏',
	wave: '👋',
	point_right: '👉',
	point_left: '👈',
	muscle: '💪',
	fist: '✊',
	heart: '❤️',
	broken_heart: '💔',
	fire: '🔥',
	star: '⭐',
	sparkles: '✨',
	rocket: '🚀',
	tada: '🎉',
	bulb: '💡',
	eyes: '👀',
	100: '💯',
	poop: '💩',
	coffee: '☕',
	beer: '🍺',
	cake: '🎂',
	sunny: '☀️',
	rainbow: '🌈',
	zap: '⚡',
	white_check_mark: '✅',
	x: '❌',
	warning: '⚠️',
	question: '❓',
	exclamation: '❗',
};

const EMOJI_CODE_RE = /:([a-z0-9_+-]+):/gi;

/**
 * 判断文本里是否有 `:xxx:` 形式的 emoji 短代码
 * @param {string} text
 * @returns {boolean}
 */
function hasEmojiCode(text) {
	return typeof text === 'string' && /:[a-z0-9_+-]+:/i.test(text);
}

/**
 * 把 `:smile:` 这类短代码换成 emoji 字符
 * @param {string} text
 * @returns {string}
 */
function emojify(text) {
	if (!hasEmojiCode(text)) {
		return text;
	}
	return text.replace(EMOJI_CODE_RE, (match, name) => {
		const key = String(name).toLowerCase();
		return Object.prototype.hasOwnProperty.call(EMOJI_MAP, key) ? EMOJI_MAP[key] : match;
	});
}

/**
 * 替换 HTML 中的 emoji 代码为实际 emoji
 * 不含短代码时原样返回，零开销
 * @param {string} html 包含 emoji 代码的 HTML
 * @returns {Promise<string>} 替换后的 HTML
 */
export async function replaceEmojiInHtml(html) {
	if (!html) return html;
	return emojify(html);
}

