import { Context } from 'hono';
import { Bindings } from '../../bindings';
import {
	assertValidEmotionJsonUrl,
	loadFeatureSettings,
	normalizeAdminLanguage,
	normalizeWidgetLanguage,
	saveFeatureSettings
} from '../../utils/featureSettings';

export const getFeatureSettings = async (c: Context<{ Bindings: Bindings }>) => {
	try {
		const settings = await loadFeatureSettings(c.env);
		return c.json(settings);
	} catch (e: any) {
		return c.json({ message: e.message || 'Failed to load feature settings' }, 500);
	}
};

export const updateFeatureSettings = async (c: Context<{ Bindings: Bindings }>) => {
	try {
		const body = await c.req.json();
		const enableCommentLike =
			typeof body.enableCommentLike === 'boolean'
				? body.enableCommentLike
				: undefined;
		const enableImageLightbox =
			typeof body.enableImageLightbox === 'boolean'
				? body.enableImageLightbox
				: undefined;
		const rawCommentPlaceholder =
			typeof body.commentPlaceholder === 'string' ? body.commentPlaceholder : undefined;
		const commentPlaceholder =
			rawCommentPlaceholder !== undefined ? rawCommentPlaceholder.trim() : undefined;

		const visibleDomains = Array.isArray(body.visibleDomains)
			? (body.visibleDomains as string[])
			: undefined;
		
		// 未提供时保持原值；提供了则按三语言白名单归一化，挡住已下线的语言码
		const adminLanguage = typeof body.adminLanguage === 'string' ? normalizeAdminLanguage(body.adminLanguage) : undefined;
		const widgetLanguage = typeof body.widgetLanguage === 'string' ? normalizeWidgetLanguage(body.widgetLanguage) : undefined;
		const emotionJson =
			typeof body.emotionJson === 'string' ? assertValidEmotionJsonUrl(body.emotionJson) : undefined;

		await saveFeatureSettings(c.env, {
			enableCommentLike,
			enableImageLightbox,
			commentPlaceholder,
			visibleDomains,
			adminLanguage,
			widgetLanguage,
			emotionJson
		});

		return c.json({ message: '保存成功！' });
	} catch (e: any) {
		return c.json({ message: e.message || 'Failed to save feature settings' }, 500);
	}
};
