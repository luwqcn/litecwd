/**
 * 开发调试脚本
 */

import { LiteCWDComments } from './index.js';

// 本地存储的 key
const STORAGE_KEY = 'litecwd-dev-config';

// 默认配置
const DEFAULT_CONFIG = {
	el: '#comments',
	apiBaseUrl: 'https://litecwd.weiqiang.org',
	siteId: 'litecwd-dev-config',
	theme: 'light', // 默认 light / dark
	postSlug: '',
};

let widgetInstance = null;

/**
 * 从本地存储加载配置
 */
function loadConfigFromStorage() {
	try {
		const saved = localStorage.getItem(STORAGE_KEY);
		if (saved) {
			return { ...DEFAULT_CONFIG, ...JSON.parse(saved) };
		}
	} catch (e) {
	}
	return DEFAULT_CONFIG;
}

/**
 * 保存配置到本地存储
 */
function saveConfigToStorage(config) {
	try {
		localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
	} catch (e) {
	}
}

/**
 * 将配置填充到输入框
 */
function populateInputs(config) {
	const apiBaseUrlInput = document.getElementById('apiBaseUrl');
	const themeSelect = document.getElementById('theme');
	const siteIdInput = document.getElementById('siteId');
	const postSlugInput = document.getElementById('postSlug');

	if (apiBaseUrlInput) apiBaseUrlInput.value = config.apiBaseUrl || DEFAULT_CONFIG.apiBaseUrl;
	if (themeSelect) themeSelect.value = config.theme || DEFAULT_CONFIG.theme;
	if (siteIdInput) siteIdInput.value = config.siteId || DEFAULT_CONFIG.siteId || '';
	if (postSlugInput) postSlugInput.value = config.postSlug || DEFAULT_CONFIG.postSlug || '';
}

/**
 * 从输入框获取当前配置
 */
function getConfigFromInputs() {
	const apiBaseUrl = document.getElementById('apiBaseUrl')?.value || DEFAULT_CONFIG.apiBaseUrl;
	const theme = document.getElementById('theme')?.value || DEFAULT_CONFIG.theme;
	const siteId = document.getElementById('siteId')?.value || DEFAULT_CONFIG.siteId || '';
	const postSlug = document.getElementById('postSlug')?.value || DEFAULT_CONFIG.postSlug || '';
	const lang = document.getElementById('lang')?.value || DEFAULT_CONFIG.lang;
	return { apiBaseUrl, theme, siteId, postSlug, lang };
}

/**
 * 初始化 widget
 */
async function initWidget() {
	const config = getConfigFromInputs();

	// 保存到本地存储
	saveConfigToStorage(config);

	// 如果已存在实例，先卸载
	if (widgetInstance) {
		widgetInstance.unmount();
		widgetInstance = null;
	}

	// 清空容器
	const container = document.getElementById('comments');
	if (container) {
		container.innerHTML = '';
	}

	// 创建新实例
	try {
		widgetInstance = new LiteCWDComments({
			el: '#comments',
			apiBaseUrl: config.apiBaseUrl,
			siteId: config.siteId,
			postSlug: config.postSlug,
			lang: config.lang,
			theme: config.theme,
		});
		widgetInstance.mount();
		applyPageTheme(config.theme);
	} catch (error) {}
}

/**
 * 切换主题
 */
function toggleTheme() {
	if (!widgetInstance) {
		return;
	}

	const currentConfig = widgetInstance.getConfig();
	const newTheme = currentConfig.theme === 'light' ? 'dark' : 'light';
	widgetInstance.updateConfig({ theme: newTheme });
	applyPageTheme(newTheme);

	// 更新下拉框
	const themeSelect = document.getElementById('theme');
	if (themeSelect) {
		themeSelect.value = newTheme;
	}

	// 保存到本地存储
	const config = getConfigFromInputs();
	config.theme = newTheme;
	saveConfigToStorage(config);

}

/**
 * 同步预览页底色（内嵌组件看不见外层样式，这里手动跟随）
 * @param {'light'|'dark'} theme
 */
function applyPageTheme(theme) {
	if (typeof document === 'undefined') {
		return;
	}
	if (theme === 'dark') {
		document.body.setAttribute('data-theme', 'dark');
	} else {
		document.body.removeAttribute('data-theme');
	}
}

/**
 * 清除本地存储的配置
 */
function clearConfig() {
	try {
		localStorage.removeItem(STORAGE_KEY);
		populateInputs(DEFAULT_CONFIG);
	} catch (e) {
	}
}

// 将函数挂载到 window 对象，使其在 HTML 中可访问
window.initWidget = initWidget;
window.toggleTheme = toggleTheme;
window.clearConfig = clearConfig;

// 页面加载完成后自动初始化
document.addEventListener('DOMContentLoaded', () => {


	// 从本地存储加载配置并填充到输入框
	const savedConfig = loadConfigFromStorage();
	populateInputs(savedConfig);

	// 初始化 widget
	initWidget();
});

// 监听输入框变化，实时保存
document.addEventListener('DOMContentLoaded', () => {
	const inputs = ['apiBaseUrl', 'theme', 'siteId', 'postSlug'];
	inputs.forEach((id) => {
		const element = document.getElementById(id);
		if (element) {
			element.addEventListener('change', () => {
				const config = getConfigFromInputs();
				saveConfigToStorage(config);
			});
		}
	});
});

// 导出类型（用于调试）
window.LiteCWDComments = LiteCWDComments;
