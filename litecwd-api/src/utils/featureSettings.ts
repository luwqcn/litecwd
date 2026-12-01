import { Bindings } from '../bindings';

export const FEATURE_COMMENT_LIKE_KEY = 'comment_feature_comment_like';
export const FEATURE_IMAGE_LIGHTBOX_KEY = 'comment_feature_image_lightbox';
export const FEATURE_COMMENT_PLACEHOLDER_KEY = 'comment_feature_placeholder';
export const FEATURE_VISIBLE_DOMAINS_KEY = 'admin_visible_domains';
export const FEATURE_ADMIN_LANGUAGE_KEY = 'admin_language';
export const FEATURE_WIDGET_LANGUAGE_KEY = 'widget_language';
export const FEATURE_EMOTION_JSON_KEY = 'comment_feature_emotion_json';

// 与管理端 src/i18n.ts 的 SUPPORTED_LOCALES 保持一致；widget 额外支持 auto
const ADMIN_LANGUAGES = ['zh-CN', 'zh-TW', 'en-US'];
const WIDGET_LANGUAGES = [...ADMIN_LANGUAGES, 'auto'];

export function normalizeAdminLanguage(value: string | null | undefined): string {
	return typeof value === 'string' && ADMIN_LANGUAGES.includes(value) ? value : 'zh-CN';
}

export function normalizeWidgetLanguage(value: string | null | undefined): string {
	return typeof value === 'string' && WIDGET_LANGUAGES.includes(value) ? value : 'auto';
}

export type FeatureSettings = {
	enableCommentLike: boolean;
	enableImageLightbox: boolean;
	commentPlaceholder?: string;
	visibleDomains?: string[];
	adminLanguage?: string;
	widgetLanguage?: string;
	emotionJson?: string;
};

/**
 * 校验并规整自定义表情 JSON 文件链接。
 *
 * @param value - 后台提交的 JSON 文件链接
 * @returns 去除首尾空白后的 JSON 文件链接
 */
export function assertValidEmotionJsonUrl(value: string): string {
	const trimmed = value.trim();
	if (!trimmed) {
		return '';
	}

	try {
		const url = new URL(trimmed, 'https://cwd.local');
		if (!['http:', 'https:'].includes(url.protocol) || !url.pathname.toLowerCase().endsWith('.json')) {
			throw new Error('invalid url');
		}
		return trimmed;
	} catch {
		throw new Error('表情 JSON 链接格式不正确');
	}
}

export async function loadFeatureSettings(env: Bindings): Promise<FeatureSettings> {
	await env.LITECWD_DB.prepare(
		'CREATE TABLE IF NOT EXISTS Settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)'
	).run();

	const keys = [
		FEATURE_COMMENT_LIKE_KEY,
		FEATURE_IMAGE_LIGHTBOX_KEY,
		FEATURE_COMMENT_PLACEHOLDER_KEY,
		FEATURE_VISIBLE_DOMAINS_KEY,
		FEATURE_ADMIN_LANGUAGE_KEY,
		FEATURE_WIDGET_LANGUAGE_KEY,
		FEATURE_EMOTION_JSON_KEY
	];
	const { results } = await env.LITECWD_DB.prepare(
		'SELECT key, value FROM Settings WHERE key IN (?, ?, ?, ?, ?, ?, ?)'
	)
		.bind(...keys)
		.all<{ key: string; value: string }>();

	const map = new Map<string, string>();
	for (const row of results) {
		if (row && row.key) {
			map.set(row.key, row.value);
		}
	}

	// 开关缺省视为「开启」：老库没有这些 key，保持升级前后行为一致。
	const enableCommentLikeRaw = map.get(FEATURE_COMMENT_LIKE_KEY);
	const enableCommentLike = enableCommentLikeRaw !== '0'; // Default to true if missing or '1'

	const enableImageLightboxRaw = map.get(FEATURE_IMAGE_LIGHTBOX_KEY);
	const enableImageLightbox = enableImageLightboxRaw === '1';

	const commentPlaceholder = map.get(FEATURE_COMMENT_PLACEHOLDER_KEY);
	// 历史脏数据（已下线语言码）在读取时归一，避免下发给 widget
	const adminLanguage = normalizeAdminLanguage(map.get(FEATURE_ADMIN_LANGUAGE_KEY));
	const widgetLanguage = normalizeWidgetLanguage(map.get(FEATURE_WIDGET_LANGUAGE_KEY));
	const emotionJson = map.get(FEATURE_EMOTION_JSON_KEY) ?? '';

	let visibleDomains: string[] | undefined;
	const visibleDomainsRaw = map.get(FEATURE_VISIBLE_DOMAINS_KEY);
	if (visibleDomainsRaw) {
		try {
			visibleDomains = JSON.parse(visibleDomainsRaw);
		} catch (e) {
			// ignore error
		}
	}

	return {
		enableCommentLike,
		enableImageLightbox,
		commentPlaceholder,
		visibleDomains,
		adminLanguage,
		widgetLanguage,
		emotionJson
	};
}

export async function saveFeatureSettings(
	env: Bindings,
	settings: Partial<FeatureSettings>
) {
	await env.LITECWD_DB.prepare(
		'CREATE TABLE IF NOT EXISTS Settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)'
	).run();

	const entries: { key: string; value: string | undefined }[] = [
		{
			key: FEATURE_COMMENT_LIKE_KEY,
			value:
				typeof settings.enableCommentLike === 'boolean'
					? settings.enableCommentLike
						? '1'
						: '0'
					: undefined
		},
		{
			key: FEATURE_IMAGE_LIGHTBOX_KEY,
			value:
				typeof settings.enableImageLightbox === 'boolean'
					? settings.enableImageLightbox
						? '1'
						: '0'
					: undefined
		},
		{
			key: FEATURE_COMMENT_PLACEHOLDER_KEY,
			value: settings.commentPlaceholder
		},
		{
			key: FEATURE_VISIBLE_DOMAINS_KEY,
			value: settings.visibleDomains ? JSON.stringify(settings.visibleDomains) : undefined
		},
		{
			key: FEATURE_ADMIN_LANGUAGE_KEY,
			value: settings.adminLanguage
		},
		{
			key: FEATURE_WIDGET_LANGUAGE_KEY,
			value: settings.widgetLanguage
		},
		{
			key: FEATURE_EMOTION_JSON_KEY,
			value: settings.emotionJson !== undefined ? assertValidEmotionJsonUrl(settings.emotionJson) : undefined
		}
	];

	for (const entry of entries) {
		if (entry.value !== undefined) {
			await env.LITECWD_DB.prepare('REPLACE INTO Settings (key, value) VALUES (?, ?)')
				.bind(entry.key, entry.value)
				.run();
		}
	}
}
