/**
 * LiteCWDComments 主类
 * 使用 Shadow DOM 隔离样式
 */

import { createApiClient } from './api.js';
import { createCommentStore } from './store.js';
import { CommentForm } from '@/components/CommentForm.js';
import { CommentList } from '@/components/CommentList.js';
import { ImagePreview } from '@/components/ImagePreview.js';
import { EMOJI_GROUPS } from '@/utils/emoji.js';
import styles from '@/styles/main.css?inline';
import { locales } from '@/locales/index.js';

const DEFAULT_PLACEHOLDER = '雁过留痕...';

/**
 * 浏览器空闲时执行，避免与首屏争抢主线程
 */
function whenIdle(fn, timeout = 2000) {
	if (typeof window === 'undefined') {
		return;
	}
	if (typeof window.requestIdleCallback === 'function') {
		window.requestIdleCallback(fn, { timeout });
	} else {
		window.setTimeout(fn, 120);
	}
}

/**
 * LiteCWDComments 评论组件主类
 */
export class LiteCWDComments {
	/**
	 * @param {Object} config - 配置对象
	 * @param {string|HTMLElement} config.el - 挂载元素选择器或 DOM 元素
	 * @param {string} config.apiBaseUrl - API 基础地址
	 * @param {'light'|'dark'} [config.theme] - 主题（可选）
	 * @param {number} [config.pageSize] - 每页评论数（可选，默认 20）
	 *
	 * 以下字段由组件自动推导或从后端读取，无需通过 config 传入：
	 * - postSlug：window.location.origin + window.location.pathname
	 * - postTitle：document.title 或 postSlug
	 * - postUrl：window.location.origin + window.location.pathname
	 * - avatarPrefix/adminBadge/adminKeyRequired：通过 /api/config/comments 接口获取
	 */
	constructor(config) {
		this.config = { ...config };
		// 表情用内置 Unicode emoji：系统字体渲染，零图片请求、零外部 JSON 依赖
		this.emotionGroups = EMOJI_GROUPS;
		if (config.siteId) {
			this.config.siteId = config.siteId;
		}
		if (typeof window !== 'undefined' && !this.config.postSlug) {
			this.config.postSlug = window.location.pathname;
		}
		if (typeof document !== 'undefined') {
			this.config.postTitle = document.title || this.config.postSlug;
		}
		if (typeof window !== 'undefined') {
			this.config.postUrl = window.location.origin + window.location.pathname;
		}
		this.hostElement = this._resolveElement(config.el);
		this.shadowRoot = null;
		this.mountPoint = null;
		this.commentForm = null;
		this.commentList = null;
		this.imagePreview = null;
		this.formContainer = null;
		this.customStyleElement = null;
		this.store = null;
		this.unsubscribe = null;
		this.api = null;
		this._pvElement = null;

		this._mounted = false;

		this.localeData = locales['zh-CN'];
		this._applyLanguage();
		this.t = this.t.bind(this);
	}

	/**
	 * 翻译函数
	 */
	t(key, params = {}) {
		let text = this.localeData[key] || key;
		for (const [k, v] of Object.entries(params)) {
			text = text.replace(`{${k}}`, v);
		}
		return text;
	}

	/**
	 * 解析挂载元素
	 * @private
	 */
	_resolveElement(el) {
		if (typeof document === 'undefined') {
			return null;
		}
		if (!el) {
			return null;
		}
		if (typeof el === 'string') {
			const element = document.querySelector(el);
			if (!element || !(element instanceof HTMLElement)) {
				return null;
			}
			return element;
		}
		if (el instanceof HTMLElement) {
			return el;
		}
		return null;
	}

	/**
	 * 应用语言设置：config.lang > 自动识别
	 * @private
	 */
	_applyLanguage(lang) {
		let target = lang || 'auto';
		if (target === 'auto' && typeof navigator !== 'undefined') {
			const browserLang = navigator.language || navigator.userLanguage || '';
			target = browserLang.toLowerCase().startsWith('en') ? 'en-US' : 'zh-CN';
		}
		if (!locales[target]) {
			target = 'zh-CN';
		}
		this.localeData = locales[target];
	}

	/**
	 * 拉取服务端配置
	 * @private
	 */
	async _loadServerConfig() {
		try {
			const base = this.config.apiBaseUrl;
			if (!base) {
				return {};
			}
			const apiBaseUrl = base.replace(/\/$/, '');
			const res = await fetch(`${apiBaseUrl}/api/config/comments`);
			if (!res.ok) {
				return {};
			}
			const data = await res.json();
			return {
				adminKeyRequired: !!data.adminKeyRequired,
				adminBadge: data.adminBadge || '',
				adminEnabled: !!data.adminEnabled,
				avatarPrefix: data.avatarPrefix || '',
				allowedDomains: Array.isArray(data.allowedDomains) ? data.allowedDomains : [],
				enableCommentLike: typeof data.enableCommentLike === 'boolean' ? data.enableCommentLike : true,
				enableEmotion: typeof data.enableEmotion === 'boolean' ? data.enableEmotion : true,
				enableImageLightbox: typeof data.enableImageLightbox === 'boolean' ? data.enableImageLightbox : false,
				requireReview: !!data.requireReview,
				commentPlaceholder: typeof data.commentPlaceholder === 'string' ? data.commentPlaceholder : undefined,
				widgetLanguage: typeof data.widgetLanguage === 'string' ? data.widgetLanguage : undefined,
			};
		} catch (e) {
			return {};
		}
	}

	/**
	 * 挂载组件
	 */
	mount() {
		if (this._mounted) {
			return;
		}
		if (this.hostElement) {
			this.shadowRoot = this.hostElement.attachShadow({ mode: 'open' });
			const styleElement = document.createElement('style');
			if (typeof styles === 'string') {
				styleElement.textContent = styles;
			} else if (styles && typeof styles === 'object' && 'default' in styles) {
				styleElement.textContent = styles.default;
			}
			this.shadowRoot.appendChild(styleElement);
			this.mountPoint = document.createElement('div');
			this.mountPoint.className = 'litecwd-comments-container';
			this.shadowRoot.appendChild(this.mountPoint);
			const theme = this.config.theme || 'light';
			this.mountPoint.setAttribute('data-theme', theme);
			this._applyCustomCss();
		}

		(async () => {
			// 列表请求与配置请求并行发出：原来先等 /api/config/comments 回来再拉列表，
			// 跨域部署时白白多一个往返。头像前缀改由服务端按站点配置决定，
			// 列表请求不再依赖配置结果。
			const api = createApiClient(this.config);
			this.api = api;
			const prefetched = api
				.fetchComments(1, this.config.pageSize || 20)
				.catch((e) => ({ __error: e }));

			const serverConfig = await this._loadServerConfig();
			if (!this._mounted) {
				return;
			}

			// 语言：config.lang 优先，其次服务端设置，最后自动识别
			if (!this.config.lang && serverConfig.widgetLanguage) {
				this._applyLanguage(serverConfig.widgetLanguage);
			}

			// 域名白名单校验
			const allowed = serverConfig.allowedDomains;
			if (allowed && allowed.length > 0 && typeof window !== 'undefined') {
				const currentHostname = window.location.hostname;
				const isAllowed = allowed.some((domain) => {
					return currentHostname === domain || currentHostname.endsWith('.' + domain);
				});
				if (!isAllowed) {
					if (this.mountPoint) {
						this.mountPoint.innerHTML = `
            <div class="litecwd-domain-block">${this.t('domainUnauthorized', { domain: currentHostname })}</div>
          `;
					}
					return;
				}
			}

			if (serverConfig.avatarPrefix) {
				this.config.avatarPrefix = serverConfig.avatarPrefix;
			}
			this.config.adminKeyRequired = !!serverConfig.adminKeyRequired;
			if (serverConfig.adminEnabled) {
				this.config.adminBadge = serverConfig.adminBadge;
			}
			this.config.requireReview = !!serverConfig.requireReview;
			this.config.enableCommentLike = serverConfig.enableCommentLike;
			this.config.enableImageLightbox = serverConfig.enableImageLightbox;

			// 后台「功能设置」可关闭表情按钮：关掉后不给表单/回复框传表情组，
			// CommentForm.renderEmotionPicker 会因空数组而不渲染按钮。
			if (serverConfig.enableEmotion === false) {
				this.emotionGroups = [];
			}

			if (this.config.enableImageLightbox === true) {
				if (this.mountPoint && !this.imagePreview) {
					this.imagePreview = new ImagePreview(this.mountPoint);
					this.mountPoint.addEventListener('click', (e) => this._handleImageClick(e));
				}
			}

			// 占位文字优先级：页面显式传入 > 后台「功能设置」的全局值 > 内置默认。
			// 页面级参数更具体，理应压过全局；文档站要「对这一节有疑问？写下来。」
			// 这类贴合语境的文案，靠的就是这一条。页面没传就跟着后台走。
			const pagePlaceholder =
				typeof this.config.commentPlaceholder === 'string' && this.config.commentPlaceholder.trim()
					? this.config.commentPlaceholder
					: '';
			this.config.commentPlaceholder =
				pagePlaceholder ||
				(typeof serverConfig.commentPlaceholder === 'string' && serverConfig.commentPlaceholder.trim()
					? serverConfig.commentPlaceholder
					: DEFAULT_PLACEHOLDER);

			if (this.hostElement && this.mountPoint) {
				this.store = createCommentStore(
					this.config,
					api.fetchComments.bind(api),
					api.submitComment.bind(api),
					typeof api.likeComment === 'function' ? api.likeComment.bind(api) : undefined,
				);

				this.unsubscribe = this.store.store.subscribe((state, prevState) => {
					this._onStateChange(state, prevState);
				});

				this._render();
				// 用已经发出的请求，不再重复拉一次
				this.store.loadComments(1, prefetched);
			}

			// 埋点与 PV 不阻塞渲染，放到空闲时段
			whenIdle(() => {
				if (!this._mounted || !this.api) {
					return;
				}
				if (typeof this.api.trackVisit === 'function') {
					this.api.trackVisit();
				}
			});
			whenIdle(() => {
				if (!this._mounted || !this.api) {
					return;
				}
				if (typeof this.api.getPagePv === 'function') {
					this._fetchAndFillPv();
				}
			});
		})();

		this._mounted = true;
	}

	/**
	 * 卸载组件
	 */
	unmount() {
		if (!this._mounted) {
			return;
		}

		// 销毁组件
		if (this.commentForm) {
			this.commentForm.destroy();
			this.commentForm = null;
		}

		if (this.commentList) {
			this.commentList.destroy();
			this.commentList = null;
		}

		if (this.imagePreview) {
			// imagePreview 没有 destroy 方法，但它挂载在 shadowRoot 下，会被自动移除
			this.imagePreview = null;
		}

		// 取消订阅
		if (this.unsubscribe) {
			this.unsubscribe();
			this.unsubscribe = null;
		}

		// 移除 Shadow DOM - 通过替换所有子节点
		if (this.hostElement) {
			// Shadow DOM 会在清空子节点时自动移除
			while (this.hostElement.firstChild) {
				this.hostElement.removeChild(this.hostElement.firstChild);
			}
		}

		this.shadowRoot = null;
		this.mountPoint = null;
		this.store = null;
		this._mounted = false;
	}

	/**
	 * 同步行内提示条（错误 / 成功）
	 * @private
	 */
	_syncInlineBanner(kind, message) {
		if (!this.mountPoint) {
			return;
		}
		const className = kind === 'error' ? 'litecwd-error-inline' : 'litecwd-success-inline';
		const clearAction = kind === 'error' ? 'clear-error' : 'clear-success';
		const existing = this.mountPoint.querySelector('.' + className);
		if (!message) {
			if (existing) {
				existing.remove();
			}
			return;
		}
		if (existing) {
			const span = existing.querySelector('span');
			if (span) {
				span.textContent = message;
			}
			return;
		}
		const el = document.createElement('div');
		el.className = className;
		el.innerHTML = `
          <span>${message}</span>
          <button type="button" class="litecwd-error-close" data-action="${clearAction}">✕</button>
        `;
		el.querySelector(`[data-action="${clearAction}"]`).addEventListener('click', () => {
			if (kind === 'error') {
				this.store.clearError();
			} else {
				this.store.clearSuccess();
			}
		});
		this.mountPoint.insertBefore(el, this.mountPoint.firstChild);
	}

	/**
	 * 渲染组件
	 * @private
	 */
	_render() {
		if (!this.mountPoint) {
			return;
		}

		const state = this.store.store.getState();

		this._syncInlineBanner('error', state.error);
		this._syncInlineBanner('success', state.successMessage);

		if (!this.formContainer) {
			this.formContainer = document.createElement('div');
			this.mountPoint.appendChild(this.formContainer);
		}

		// 创建留言表单
		if (!this.commentForm) {
			this.commentForm = new CommentForm(this.formContainer, {
				form: state.form,
				formErrors: state.formErrors,
				submitting: state.submitting,
				onSubmit: () => this._handleSubmit(),
				onFieldChange: (field, value) => this.store.updateFormField(field, value),
				adminKeyRequired: this.config.adminKeyRequired,
				onVerifyAdmin: (key) => this.api.verifyAdminKey(key),
				placeholder: this.config.commentPlaceholder || DEFAULT_PLACEHOLDER,
				emotionGroups: this.emotionGroups,
				t: this.t,
			});
			this.commentForm.render();
		}

		// 创建留言数统计（放在主表单下方、列表上方）
		let countHeading = this.mountPoint.querySelector('.litecwd-comments-count');
		if (!countHeading) {
			countHeading = document.createElement('h3');
			countHeading.className = 'litecwd-comments-count';
			countHeading.innerHTML = `
          ${this.t('totalComments', { count: '<span class="litecwd-comments-count-number">0</span>' })}
        `;
			if (this.formContainer && this.formContainer.parentNode === this.mountPoint) {
				this.mountPoint.insertBefore(countHeading, this.formContainer.nextSibling);
			} else {
				this.mountPoint.appendChild(countHeading);
			}
		}
		const countEl = this.mountPoint.querySelector('.litecwd-comments-count-number');
		if (countEl) {
			countEl.textContent = state.pagination.totalCount;
		}

		// 创建留言列表
		if (!this.commentList) {
			const listContainer = document.createElement('div');
			this.mountPoint.appendChild(listContainer);

			this.commentList = new CommentList(listContainer, {
				comments: state.comments,
				loading: state.loading,
				error: null,
				currentPage: state.pagination.page,
				totalPages: this.store.getTotalPages(),
				replyingTo: state.replyingTo,
				replyContent: state.replyContent,
				replyError: state.replyError,
				submitting: state.submitting,
				currentUser: state.form,
				onUpdateUserInfo: (field, value) => this.store.updateFormField(field, value),
				adminBadge: this.config.adminBadge,
				enableCommentLike: this.config.enableCommentLike !== false,
				onRetry: () => this.store.loadComments(),
				onReply: (commentId) => this.store.startReply(commentId),
				onSubmitReply: async (commentId) => {
					const result = await this.store.submitReply(commentId);
					// 博主邮箱但没密钥：弹验证框，验证通过后自动重试这条回复
					if (result && result.requireAuth && this.commentForm) {
						this.commentForm.showAuthModal(() => this.store.submitReply(commentId));
					}
				},
				onCancelReply: () => this.store.cancelReply(),
				onUpdateReplyContent: (content) => this.store.updateReplyContent(content),
				onClearReplyError: () => this.store.clearReplyError(),
				replyPlaceholder: this.config.commentPlaceholder || DEFAULT_PLACEHOLDER,
				emotionGroups: this.emotionGroups,
				onPrevPage: () => {
					const currentState = this.store.store.getState();
					this.store.goToPage(currentState.pagination.page - 1);
				},
				onNextPage: () => {
					const currentState = this.store.store.getState();
					this.store.goToPage(currentState.pagination.page + 1);
				},
				onGoToPage: (page) => this.store.goToPage(page),
				onLikeComment: (commentId, isLike) => {
					if (this.store && typeof this.store.likeComment === 'function') {
						this.store.likeComment(commentId, isLike);
					}
				},
				t: this.t,
			});
			this.commentList.render();
		}
	}

	/**
	 * 状态变化处理
	 * @private
	 */
	_onStateChange(state, prevState) {
		if (!this._mounted) {
			return;
		}

		// 根据回复状态显示/隐藏主留言表单
		if (this.commentForm?.elements?.root) {
			const formRoot = this.commentForm.elements.root;
			if (state.replyingTo !== null) {
				formRoot.style.display = 'none';
			} else {
				formRoot.style.display = '';
			}
		}

		// 更新留言表单
		if (this.commentForm) {
			this.commentForm.setProps({
				form: state.form,
				formErrors: state.formErrors,
				submitting: state.submitting,
				adminKeyRequired: this.config.adminKeyRequired,
				emotionGroups: this.emotionGroups,
			});
		}

		// 更新提示条
		this._syncInlineBanner('error', state.error);
		this._syncInlineBanner('success', state.successMessage);

		// 更新留言数统计
		const countEl = this.mountPoint?.querySelector('.litecwd-comments-count-number');
		if (countEl) {
			countEl.textContent = state.pagination.totalCount;
		}

		// 更新留言列表
		if (this.commentList) {
			this.commentList.setProps({
				comments: state.comments,
				loading: state.loading,
				currentPage: state.pagination.page,
				totalPages: this.store.getTotalPages(),
				replyingTo: state.replyingTo,
				replyContent: state.replyContent,
				replyError: state.replyError,
				submitting: state.submitting,
				currentUser: state.form,
				emotionGroups: this.emotionGroups,
			});
		}

		const pageChanged =
			prevState && prevState.pagination && state && state.pagination && state.pagination.page !== prevState.pagination.page;

		if (pageChanged) {
			this._scrollToCommentsTop();
		}
	}

	/**
	 * 处理留言提交
	 * @private
	 */
	async _handleSubmit() {
		const result = await this.store.submitNewComment();
		if (result.success) {
			// 表单内容已在 store 中清空
			// 更新表单组件
			if (this.commentForm) {
				this.commentForm.state.localForm = { ...this.store.store.getState().form };
				this.commentForm.render();
			}
		}
		return result;
	}

	/**
	 * 更新配置
	 * @param {Object} newConfig - 新配置
	 */
	updateConfig(newConfig) {
		const prevConfig = { ...this.config };

		Object.assign(this.config, newConfig);
		if (newConfig.siteId !== undefined) {
			this.config.siteId = newConfig.siteId;
		}
		if (typeof window !== 'undefined' && !this.config.postSlug) {
			this.config.postSlug = window.location.pathname;
		}
		if (typeof document !== 'undefined') {
			this.config.postTitle = document.title || this.config.postSlug;
		}
		if (typeof window !== 'undefined') {
			this.config.postUrl = window.location.origin + window.location.pathname;
		}

		// 更新语言
		if (newConfig.lang) {
			this._applyLanguage(newConfig.lang);
		}

		// 更新主题
		if (newConfig.theme && this.mountPoint) {
			this.mountPoint.setAttribute('data-theme', newConfig.theme);
		}

		const shouldReload =
			this.config.apiBaseUrl !== prevConfig.apiBaseUrl ||
			this.config.pageSize !== prevConfig.pageSize ||
			this.config.postSlug !== prevConfig.postSlug ||
			this.config.siteId !== prevConfig.siteId;

		if (shouldReload) {
			const api = createApiClient(this.config);
			this.api = api;

			if (this.unsubscribe) {
				this.unsubscribe();
			}

			this.store = createCommentStore(
				this.config,
				api.fetchComments.bind(api),
				api.submitComment.bind(api),
				typeof api.likeComment === 'function' ? api.likeComment.bind(api) : undefined,
			);

			this.unsubscribe = this.store.store.subscribe((state, prevState) => {
				this._onStateChange(state, prevState);
			});

			this.store.loadComments();
		}
		this._applyCustomCss();
	}

	_scrollToCommentsTop() {
		if (typeof window === 'undefined') {
			return;
		}
		const target = this.hostElement || this.mountPoint;
		if (!target || typeof target.scrollIntoView !== 'function') {
			return;
		}
		target.scrollIntoView({ behavior: 'smooth', block: 'start' });
	}

	_applyCustomCss() {
		if (!this.shadowRoot) {
			return;
		}
		const rawUrl = this.config && typeof this.config.customCssUrl === 'string' ? this.config.customCssUrl : '';
		const url = rawUrl.trim();
		if (!url) {
			if (this.customStyleElement && this.customStyleElement.parentNode) {
				this.customStyleElement.parentNode.removeChild(this.customStyleElement);
			}
			this.customStyleElement = null;
			return;
		}
		if (!this.customStyleElement) {
			const link = document.createElement('link');
			link.rel = 'stylesheet';
			link.href = url;
			this.shadowRoot.appendChild(link);
			this.customStyleElement = link;
			return;
		}
		this.customStyleElement.href = url;
		if (this.customStyleElement.parentNode !== this.shadowRoot) {
			this.shadowRoot.appendChild(this.customStyleElement);
		}
	}

	/**
	 * 处理图片点击
	 * @private
	 */
	_handleImageClick(e) {
		const target = e.target;
		// 检查点击的是否是留言内容中的图片
		if (target.tagName === 'IMG' && target.closest('.litecwd-comment-content')) {
			e.preventDefault();
			e.stopPropagation();
			if (this.imagePreview) {
				this.imagePreview.open(target.src);
			}
		}
	}

	/**
	 * 获取当前配置
	 * @returns {Object}
	 */
	getConfig() {
		return { ...this.config };
	}

	/**
	 * 获取并填充页面访问量
	 * @private
	 */
	async _fetchAndFillPv() {
		try {
			// 查找固定 ID 的容器
			const container = typeof document !== 'undefined' ? document.querySelector('#litecwd-page-pv') : null;

			if (!container) {
				return; // 容器不存在则静默跳过
			}

			this._pvElement = container;
			const result = await this.api.getPagePv();
			const pv = result && typeof result.pv === 'number' ? result.pv : 0;
			this._updatePvDisplay(pv);
		} catch (e) {
			// 静默失败，不影响主功能
		}
	}

	/**
	 * 更新 PV 显示
	 * @private
	 */
	_updatePvDisplay(pv) {
		if (!this._pvElement) return;
		this._pvElement.textContent = this._formatPvNumber(pv);
		this._pvElement.setAttribute('data-litecwd-pv', String(pv));
	}

	/**
	 * 格式化 PV 数字
	 * @private
	 */
	_formatPvNumber(num) {
		if (num >= 1000000) {
			return (num / 1000000).toFixed(1).replace(/\.0$/, '') + 'M';
		}
		if (num >= 1000) {
			return (num / 1000).toFixed(1).replace(/\.0$/, '') + 'k';
		}
		return String(num);
	}
}
