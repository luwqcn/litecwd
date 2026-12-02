/**
 * ReplyEditor 回复编辑器组件
 */

import { Component } from './Component.js';
import { EmotionPicker } from './EmotionPicker.js';
import { insertTextAtCursor, syncEmotionPreview } from '../utils/emotions.js';

const DEFAULT_PLACEHOLDER = '雁过留痕...';

export class ReplyEditor extends Component {
	/**
	 * @param {HTMLElement|string} container - 容器元素或选择器
	 * @param {Object} props - 组件属性
	 * @param {string} props.replyToAuthor - 被回复的作者名
	 * @param {string} props.content - 回复内容
	 * @param {string|null} props.error - 错误信息
	 * @param {boolean} props.submitting - 是否正在提交
	 * @param {Array} props.emotionGroups - 表情分组
	 * @param {Function} props.onUpdate - 内容更新回调
	 * @param {Function} props.onSubmit - 提交回调
	 * @param {Function} props.onCancel - 取消回调
	 * @param {Function} props.onClearError - 清除错误回调
	 */
	constructor(container, props = {}) {
		super(container, props);
		this.t = props.t || ((k) => k);
		const { currentUser } = props;
		this.state = {
			content: props.content || '',
			// 如果没有昵称或邮箱，显示用户信息输入框。且一旦显示，在当前编辑器生命周期内保持显示，避免输入过程中消失
			showUserInfo: !currentUser || !currentUser.name || !currentUser.email,
		};
		this.emotionPicker = null;
	}

	render() {
		const { currentUser } = this.props;
		const { showUserInfo } = this.state;
		const placeholderText = this.props.placeholder || DEFAULT_PLACEHOLDER;

		const root = this.createElement('div', {
			className: 'litecwd-reply-editor',
			children: [
				// 头部
				this.createElement('div', {
					className: 'litecwd-reply-header',
					children: [
						this.createTextElement('span', `${this.t('reply')} @${this.props.replyToAuthor}`, 'litecwd-reply-to'),
						this.createElement('button', {
							className: 'litecwd-btn-close',
							attributes: {
								type: 'button',
								onClick: () => this.handleCancel(),
							},
							text: '✕',
						}),
					],
				}),

				// 用户信息输入框（当缺少信息时显示）
				...(showUserInfo
					? [
							this.createElement('div', {
								className: 'litecwd-form-row',
								attributes: {
									style: 'margin-bottom: 12px;',
								},
								children: [
									this.createFormField(this.t('nickname'), 'text', 'name', currentUser?.name),
									this.createFormField(this.t('email'), 'email', 'email', currentUser?.email),
									this.createFormField(this.t('website'), 'url', 'url', currentUser?.url),
								],
							}),
						]
					: []),

				// 文本框
				this.createElement('div', {
					className: 'litecwd-textarea-wrap litecwd-reply-textarea-wrap',
					children: [
						this.createElement('textarea', {
							className: 'litecwd-reply-textarea',
							attributes: {
								rows: 3,
								placeholder: placeholderText,
								disabled: this.props.submitting,
								onInput: (e) => {
									this.handleInput(e);
									syncEmotionPreview(e.target);
								},
								onScroll: (e) => syncEmotionPreview(e.target),
								onKeydown: (e) => this.handleTextareaKeydown(e),
							},
						}),
						// 文字与表情的渲染层：输入框里的文字透明，靠这层显示
						this.createElement('div', {
							className: 'litecwd-textarea-mirror',
							attributes: { 'aria-hidden': 'true' },
						}),
					],
				}),

				// 错误提示
				...(this.props.error
					? [
							this.createElement('div', {
								className: 'litecwd-error-inline litecwd-error-small',
								children: [
									this.createTextElement('span', this.props.error),
									this.createElement('button', {
										className: 'litecwd-error-close',
										attributes: {
											type: 'button',
											onClick: () => this.handleClearError(),
										},
										text: '✕',
									}),
								],
							}),
						]
					: []),

				// 操作按钮：表情靠左，提交/取消靠右，同一行垂直居中
				this.createElement('div', {
					className: 'litecwd-reply-actions',
					children: [
						this.createElement('div', {
							className: 'litecwd-emotion-picker-container',
						}),
						this.createElement('button', {
							className: 'litecwd-btn litecwd-btn-primary litecwd-btn-small',
							attributes: {
								type: 'button',
								disabled: this.props.submitting || !this.state.content.trim(),
								onClick: () => this.handleSubmit(),
							},
							text: this.props.submitting ? this.t('submitting') : this.t('submit'),
						}),
						this.createElement('button', {
							className: 'litecwd-btn litecwd-btn-secondary litecwd-btn-small litecwd-btn-cancel',
							attributes: {
								type: 'button',
								disabled: this.props.submitting,
								onClick: () => this.handleCancel(),
							},
							text: this.t('cancel'),
						}),
					],
				}),
			],
		});

		// 设置文本框内容
		const textarea = root.querySelector('textarea');
		if (textarea) {
			textarea.value = this.state.content;
			syncEmotionPreview(textarea);
		}

		this.elements.root = root;
		this.empty(this.container);
		this.container.appendChild(root);
		this.renderEmotionPicker(root);
	}


	/**
	 * 渲染回复框表情选择器。
	 *
	 * @param {HTMLElement} root - 回复编辑器根元素
	 */
	renderEmotionPicker(root) {
		const groups = Array.isArray(this.props.emotionGroups) ? this.props.emotionGroups : [];
		const pickerContainer = root && root.querySelector('.litecwd-emotion-picker-container');

		// 同 CommentForm：表情包异步到达后要能补挂，先清掉上一份避免叠加
		if (this.emotionPicker) {
			this.emotionPicker.destroy();
			this.emotionPicker = null;
		}
		if (!pickerContainer) {
			return;
		}
		pickerContainer.innerHTML = '';

		if (!groups.length) {
			return;
		}

		this.emotionPicker = new EmotionPicker(pickerContainer, {
			groups,
			onSelect: (item) => this.handleEmotionSelect(item),
			t: this.t,
		});
		this.emotionPicker.render();
	}

	updateProps(prevProps) {
		// 表情包异步到达时补挂表情按钮
		if (this.props.emotionGroups !== prevProps.emotionGroups && this.elements.root) {
			this.renderEmotionPicker(this.elements.root);
		}

		// 如果外部传入的 content 变化，更新内部状态
		if (this.props.content !== this.state.content && this.props.content !== prevProps?.content) {
			this.state.content = this.props.content;
			const textarea = this.elements.root?.querySelector('.litecwd-reply-textarea');
			if (textarea) {
				textarea.value = this.state.content;
				syncEmotionPreview(textarea);
			}
		}

		this.updateUserInfoFields();
		this.updateErrorState();
		this.updateSubmittingState();
		this.updateActionState();
	}

	handleTextareaKeydown(e) {
		if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey) {
			e.stopPropagation();
		}
	}

	handleInput(e) {
		this.state.content = e.target.value;

		// 更新提交按钮的禁用状态
		const submitBtn = this.elements.root?.querySelector('.litecwd-btn-primary');
		if (submitBtn) {
			submitBtn.disabled = this.props.submitting || !this.state.content.trim();
		}

		if (this.props.onUpdate) {
			this.props.onUpdate(this.state.content);
		}
	}

	/**
	 * 插入选中的表情。
	 *
	 * @param {Object} item - 表情项
	 */
	handleEmotionSelect(item) {
		const textarea = this.elements.root?.querySelector('.litecwd-reply-textarea');
		if (!textarea) {
			return;
		}

		this.state.content = insertTextAtCursor(textarea, item.insertValue);
		syncEmotionPreview(textarea);
		if (this.props.onUpdate) {
			this.props.onUpdate(this.state.content);
		}
		this.updateActionState();
		textarea.focus();
	}

	/**
	 * 更新回复按钮状态。
	 */
	updateActionState() {
		const submitBtn = this.elements.root?.querySelector('.litecwd-btn-primary');
		if (submitBtn) {
			submitBtn.disabled = this.props.submitting || !this.state.content.trim();
		}
	}

	updateUserInfoFields() {
		const currentUser = this.props.currentUser || {};
		for (const field of ['name', 'email', 'url']) {
			const input = this.elements.root?.querySelector(`[data-litecwd-user-field="${field}"]`);
			if (input && (typeof document === 'undefined' || input !== document.activeElement)) {
				input.value = currentUser[field] || '';
			}
		}
	}

	updateErrorState() {
		const root = this.elements.root;
		if (!root) {
			return;
		}

		let errorElement = root.querySelector('.litecwd-error-inline');
		if (!this.props.error) {
			errorElement?.remove();
			return;
		}

		if (!errorElement) {
			errorElement = this.createElement('div', {
				className: 'litecwd-error-inline litecwd-error-small',
				children: [
					this.createTextElement('span', this.props.error),
					this.createElement('button', {
						className: 'litecwd-error-close',
						attributes: {
							type: 'button',
							onClick: () => this.handleClearError(),
						},
						text: '✕',
					}),
				],
			});
			const nextElement = root.querySelector('.litecwd-reply-actions');
			root.insertBefore(errorElement, nextElement);
			return;
		}

		const message = errorElement.querySelector('span');
		if (message) {
			message.textContent = this.props.error;
		}
	}

	updateSubmittingState() {
		const root = this.elements.root;
		if (!root) {
			return;
		}

		root.querySelectorAll('input, textarea').forEach((field) => {
			field.disabled = !!this.props.submitting;
		});
		const submitBtn = root.querySelector('.litecwd-btn-primary');
		if (submitBtn) {
			submitBtn.textContent = this.props.submitting ? this.t('submitting') : this.t('submit');
		}
		const cancelBtn = root.querySelector('.litecwd-btn-cancel');
		if (cancelBtn) {
			cancelBtn.disabled = !!this.props.submitting;
		}
	}

	async handleSubmit() {
		if (this.props.onSubmit) {
			try {
				await this.props.onSubmit();
			} catch {
				/* 提交失败的错误由 store 统一呈现，这里不额外处理 */
			}
		}
	}

	handleCancel() {
		if (this.props.onCancel) {
			this.props.onCancel();
		}
	}

	handleClearError() {
		if (this.props.onClearError) {
			this.props.onClearError();
		}
	}

	/**
	 * 设置内容
	 * @param {string} content - 新内容
	 */
	setContent(content) {
		this.state.content = content;
		const textarea = this.elements.root?.querySelector('textarea');
		if (textarea) {
			textarea.value = content;
		}
	}

	/**
	 * 获取内容
	 * @returns {string}
	 */
	getContent() {
		return this.state.content;
	}

	/**
	 * 聚焦文本框
	 */
	focus() {
		const textarea = this.elements.root?.querySelector('textarea');
		if (textarea) {
			textarea.focus();
		}
	}

	handleUserInfoChange(field, value) {
		if (this.props.onUpdateUserInfo) {
			this.props.onUpdateUserInfo(field, value);
		}
	}

	createFormField(placeholder, type, field, value) {
		// 无障碍名字去掉必填星号，免得读屏把「星号」念出来
		const ariaLabel = placeholder.replace(/\s*[*＊]+\s*$/, '') || placeholder;
		return this.createElement('div', {
			className: 'litecwd-form-field',
			children: [
				this.createElement('input', {
					className: 'litecwd-form-input',
					attributes: {
						type,
						placeholder,
						'aria-label': ariaLabel,
						value: value || '',
						disabled: this.props.submitting,
						dataset: { litecwdUserField: field },
						onInput: (e) => this.handleUserInfoChange(field, e.target.value),
						onKeydown: (e) => this.handleTextareaKeydown(e),
					},
				}),
			],
		});
	}

	destroy() {
		super.destroy();
	}
}
