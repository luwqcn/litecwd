/**
 * CommentForm 留言表单组件
 */

import { Component } from './Component.js';
import { AdminAuthModal } from './AdminAuthModal.js';
import { EmotionPicker } from './EmotionPicker.js';
import { auth } from '../utils/auth.js';
import {
	captureCaret,
	createEmotionImage,
	insertNodeAtCaret,
	insertTextAtCaret,
	readRichContent,
	refreshRichEmptyState,
	restoreCaret,
	setRichContent,
} from '../utils/richtext.js';

const DEFAULT_PLACEHOLDER = '雁过留痕...';

export class CommentForm extends Component {
	/**
	 * @param {HTMLElement|string} container - 容器元素或选择器
	 * @param {Object} props - 组件属性
	 * @param {Object} props.form - 表单数据
	 * @param {Object} props.formErrors - 表单错误
	 * @param {boolean} props.submitting - 是否正在提交
	 * @param {Function} props.onSubmit - 提交回调
	 * @param {Function} props.onFieldChange - 字段变化回调
	 * @param {string} props.adminEmail - 管理员邮箱
	 * @param {Array} props.emotionGroups - 表情分组
	 * @param {Function} props.onVerifyAdmin - 验证管理员回调 (returns Promise)
	 */
	constructor(container, props = {}) {
		super(container, props);
		this.t = props.t || ((k) => k);
		// 确保 localForm 的各个字段都有初始值
		const initialForm = props.form || {};
		this.state = {
			localForm: {
				name: initialForm.name || '',
				email: initialForm.email || '',
				url: initialForm.url || '',
				content: initialForm.content || '',
			},
		};
		this.modal = null;
		this.emotionPicker = null;
	}

	render() {
		const { formErrors, submitting } = this.props;
		const { localForm } = this.state;

		const canSubmit =
			localForm.name.trim() &&
			localForm.email.trim() &&
			localForm.content.trim();
		const isAdmin = this.props.adminEmail && localForm.email.trim() === this.props.adminEmail;
		const isVerified = isAdmin && auth.hasToken();
		const placeholderText = this.props.placeholder || DEFAULT_PLACEHOLDER;
		// 标签文字去掉尾部必填星号，作为无障碍名字；星号只保留在无必填约束的
		// 字段上（昵称、邮箱由语言包自带「*」），所以这里不再剥。
		const labelOf = (key) => this.t(key);

		const root = this.createElement('form', {
			className: 'litecwd-comment-form',
			attributes: {
				novalidate: true,
				onSubmit: (e) => this.handleSubmit(e),
			},
			children: [
				// 标题
				this.createTextElement('h3', this.t('formTitle'), 'litecwd-form-title'),

				// 表单字段
				this.createElement('div', {
					className: 'litecwd-form-fields',
					children: [
						// 第一行：昵称和邮箱
						this.createElement('div', {
							className: 'litecwd-form-row',
							children: [
								// 昵称
								this.createFormField(this.t('nickname'), 'text', 'name', localForm.name, formErrors.name, labelOf('nickname')),
								// 邮箱
								this.createElement('div', {
									className: 'litecwd-form-field-wrapper',
									children: [
										this.createFormField(this.t('email'), 'email', 'email', localForm.email, formErrors.email, labelOf('email')),
										isVerified
											? this.createElement('div', {
													className: 'litecwd-admin-controls',
													children: [
														this.createElement('button', {
															className: 'litecwd-btn-text',
															text: this.t('verifyAdmin'),
															attributes: {
																type: 'button',
																title: this.t('verifyAdmin') === 'verifyAdmin' ? '清除管理员凭证' : this.t('verifyAdmin'),
																onClick: () => {
																	auth.clearToken();
																	this.render();
																},
															},
														}),
													],
												})
											: null,
									],
								}),
								// 网址
								this.createFormField(this.t('website'), 'url', 'url', localForm.url, formErrors.url, labelOf('website')),
							],
						}),

						// 留言内容
						this.createElement('div', {
							className: 'litecwd-form-field',
							children: [
								this.createTextElement('label', this.t('writeComment'), 'litecwd-form-label'),
								this.createElement('div', {
									className: `litecwd-form-textarea litecwd-richtext ${formErrors.content ? 'litecwd-input-error' : ''}`,
									attributes: {
										contenteditable: submitting ? 'false' : 'true',
										role: 'textbox',
										'aria-multiline': 'true',
										'aria-label': this.t('writeComment'),
										'data-placeholder': placeholderText,
										spellcheck: 'false',
										onInput: () => this.handleContentInput(),
										onKeydown: (e) => this.handleContentKeydown(e),
										onPaste: (e) => this.handleContentPaste(e),
										onDrop: (e) => e.preventDefault(),
										onBlur: () => this.saveContentRange(),
									},
								}),
								...(formErrors.content ? [this.createTextElement('span', formErrors.content, 'litecwd-error-text')] : []),
							],
						}),
					],
				}),

				// 操作按钮：表情靠左，提交靠右，同一行垂直居中
				this.createElement('div', {
					className: 'litecwd-form-actions',
					children: [
						this.createElement('div', {
							className: 'litecwd-emotion-picker-container',
						}),
						this.createElement('button', {
							className: 'litecwd-btn litecwd-btn-primary',
							attributes: {
								type: 'submit',
								disabled: submitting || !canSubmit,
							},
							text: submitting ? this.t('submitting') : this.t('submit'),
						}),
					],
				}),
			],
		});

		// 设置输入框的值
		this.setInputValues(root, localForm);

		this.elements.root = root;
		this.empty(this.container);
		this.container.appendChild(root);
		this.renderEmotionPicker(root);
	}


	/**
	 * 渲染评论框表情选择器。
	 *
	 * @param {HTMLElement} root - 表单根元素
	 */
	renderEmotionPicker(root) {
		const groups = Array.isArray(this.props.emotionGroups) ? this.props.emotionGroups : [];
		const pickerContainer = root && root.querySelector('.litecwd-emotion-picker-container');

		// 表情包在空闲时才异步到达，这里可能被调用第二次；先拆掉上一份，免得按钮叠出来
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
		// 表单只在 render() 里挂表情按钮，而表情包是异步到的，这里补挂一次
		if (this.props.emotionGroups !== prevProps.emotionGroups && this.elements.root) {
			this.renderEmotionPicker(this.elements.root);
		}

		// 只在非提交状态时同步表单数据（避免覆盖用户正在输入的内容）
		if (!this.props.submitting && this.props.form !== prevProps.form) {
			// 保留当前正在输入的内容
			const currentName = this.state.localForm.name || '';
			const currentEmail = this.state.localForm.email || '';
			const currentUrl = this.state.localForm.url || '';
			const currentContent = this.state.localForm.content || '';

			this.state.localForm = {
				name: this.props.form.name || currentName,
				email: this.props.form.email || currentEmail,
				url: this.props.form.url || currentUrl,
				content: this.props.form.content !== undefined ? this.props.form.content : currentContent,
			};

			// 同步更新 DOM 值（不重新渲染）
			if (this.elements.root) {
				this.setInputValues(this.elements.root, this.state.localForm);
			}
		}

		// 更新提交按钮状态和错误提示
		if (this.elements.root) {
			this.updateFormState();
		}
	}

	/**
	 * 更新表单状态（按钮、错误提示等）
	 */
	updateFormState() {
		const { formErrors, submitting } = this.props;
		const { localForm } = this.state;

		const canSubmit =
			localForm.name.trim() &&
			localForm.email.trim() &&
			localForm.content.trim();

		// 更新提交按钮状态
		const submitBtn = this.elements.root.querySelector('button[type="submit"]');
		if (submitBtn) {
			submitBtn.disabled = submitting || !canSubmit;
			submitBtn.textContent = submitting ? this.t('submitting') : this.t('submit');
		}

		// 更新输入框禁用状态
		const inputs = this.elements.root.querySelectorAll('input');
		inputs.forEach((input) => {
			input.disabled = submitting;
		});
		const editor = this.elements.root.querySelector('.litecwd-richtext');
		if (editor) {
			editor.setAttribute('contenteditable', submitting ? 'false' : 'true');
		}

		// 更新错误提示
		this.updateErrors(formErrors);
	}

	/**
	 * 更新错误提示
	 */
	updateErrors(formErrors) {
		if (!this.elements.root) return;

		const nameInput = this.elements.root.querySelector('input[name="name"]');
		this.updateFieldError(nameInput, formErrors?.name);

		const emailInput = this.elements.root.querySelector('input[name="email"]');
		this.updateFieldError(emailInput, formErrors?.email);

		const urlInput = this.elements.root.querySelector('input[name="url"]');
		this.updateFieldError(urlInput, formErrors?.url);

		const contentEditor = this.elements.root.querySelector('.litecwd-richtext');
		this.updateFieldError(contentEditor, formErrors?.content);
	}

	/**
	 * 更新单个字段的错误状态
	 */
	updateFieldError(element, error) {
		if (!element) return;

		// 移除或添加错误样式
		if (error) {
			element.classList.add('litecwd-input-error');
		} else {
			element.classList.remove('litecwd-input-error');
		}

		// 查找并更新/移除错误提示元素
		// 文本框外面多套了一层渲染镜像，错误提示挂在 .litecwd-form-field 上，
		// 不能只看 parentElement
		const parent = element.closest('.litecwd-form-field') || element.parentElement;
		let errorSpan = parent.querySelector('.litecwd-error-text');
		if (error) {
			if (!errorSpan) {
				errorSpan = document.createElement('span');
				errorSpan.className = 'litecwd-error-text';
				parent.appendChild(errorSpan);
			}
			errorSpan.textContent = error;
		} else if (errorSpan) {
			errorSpan.remove();
		}
	}

	/**
	 * 创建表单字段
	 * @param {string} label - 标签文字（视觉隐藏，供无障碍读取）
	 * @param {string} type - input 类型
	 * @param {string} fieldName - 字段名
	 * @param {string} value - 当前值
	 * @param {string} error - 错误提示
	 * @param {string} placeholder - 占位文字（昵称、邮箱带「*」表示必填）
	 */
	createFormField(label, type, fieldName, value, error, placeholder = '') {
		// 无障碍名字去掉必填星号，免得读屏把「星号」念出来
		const ariaLabel = placeholder.replace(/\s*[*＊]+\s*$/, '') || label;
		return this.createElement('div', {
			className: 'litecwd-form-field',
			children: [
				this.createTextElement('label', label, 'litecwd-form-label'),
				this.createElement('input', {
					className: `litecwd-form-input ${error ? 'litecwd-input-error' : ''}`,
					attributes: {
						type,
						name: fieldName,
						value: value || '',
						placeholder,
						'aria-label': ariaLabel,
						disabled: this.props.submitting,
						onInput: (e) => this.handleFieldChange(fieldName, e.target.value),
						onBlur: (e) => {
							if (fieldName === 'email') this.handleEmailBlur(e.target.value);
						},
						onKeydown: (e) => this.handleContentKeydown(e),
					},
				}),
				...(error ? [this.createTextElement('span', error, 'litecwd-error-text')] : []),
			],
		});
	}

	/**
	 * 设置输入框的值
	 */
	setInputValues(root, form) {
		const nameInput = root.querySelector('input[name="name"]');
		const emailInput = root.querySelector('input[name="email"]');
		const urlInput = root.querySelector('input[name="url"]');
		const contentEditor = root.querySelector('.litecwd-richtext');

		if (nameInput) nameInput.value = form.name || '';
		if (emailInput) emailInput.value = form.email || '';
		if (urlInput) urlInput.value = form.url || '';
		if (contentEditor) {
			// 每次按键都会经 store 回流一次表单数据；内容没变就别重建节点，
			// 否则光标会被送回开头
			const nextContent = form.content || '';
			if (readRichContent(contentEditor) !== nextContent) {
				setRichContent(contentEditor, nextContent);
			}
			refreshRichEmptyState(contentEditor);
		}
	}

	handleFieldChange(field, value) {
		this.state.localForm[field] = value;
		if (this.props.onFieldChange) {
			this.props.onFieldChange(field, value);
		}
		// 实时更新按钮状态
		if (this.elements.root) {
			this.updateFormState();
		}
	}

	/**
	 * 编辑器内容变化。
	 */
	handleContentInput() {
		const editor = this.elements.root?.querySelector('.litecwd-richtext');
		if (!editor) {
			return;
		}
		refreshRichEmptyState(editor);
		this.handleFieldChange('content', readRichContent(editor));
	}

	/**
	 * 记下光标位置：点表情按钮会让编辑器失焦，插入前要还原。
	 */
	saveContentRange() {
		const editor = this.elements.root?.querySelector('.litecwd-richtext');
		if (!editor) {
			return;
		}
		this.contentRange = captureCaret(editor);
	}

	/**
	 * 把光标还原到失焦前的位置。
	 *
	 * @param {HTMLElement} editor - 编辑器根元素
	 */
	restoreContentRange(editor) {
		restoreCaret(editor, this.contentRange);
	}

	/**
	 * 粘贴只收纯文本，避免把外部富文本样式带进来。
	 *
	 * @param {ClipboardEvent} e - 粘贴事件
	 */
	handleContentPaste(e) {
		e.preventDefault();
		const text = e.clipboardData?.getData('text/plain') || '';
		if (!text) {
			return;
		}
		insertTextAtCaret(this.elements.root.querySelector('.litecwd-richtext'), text);
		this.handleContentInput();
	}

	/**
	 * 插入选中的表情。
	 *
	 * @param {Object} item - 表情项
	 */
	handleEmotionSelect(item) {
		const editor = this.elements.root?.querySelector('.litecwd-richtext');
		if (!editor) {
			return;
		}

		this.restoreContentRange(editor);
		if (item.type === 'image' && item.url) {
			insertNodeAtCaret(editor, createEmotionImage(item.url, item.label));
		} else {
			insertTextAtCaret(editor, item.icon || item.label || '');
		}

		refreshRichEmptyState(editor);
		this.handleFieldChange('content', readRichContent(editor));
		editor.focus();
	}

	handleContentKeydown(e) {
		// 回车交给浏览器会插 <div>/<br>，这里统一成 \n，读写才对得上
		if (e.key === 'Enter' && !e.isComposing) {
			e.preventDefault();
			insertTextAtCaret(this.elements.root.querySelector('.litecwd-richtext'), '\n');
			this.handleContentInput();
			return;
		}

		if (
			e.key === '/' &&
			!e.ctrlKey &&
			!e.metaKey &&
			!e.altKey &&
			!e.shiftKey
		) {
			e.stopPropagation();
		}
	}

	async handleSubmit(e) {
		e.preventDefault();
		const email = this.state.localForm.email?.trim();
		const adminEmail = this.props.adminEmail;
		if (adminEmail && email && email === adminEmail && !auth.hasToken()) {
			this.showAuthModal();
			return;
		}
		if (this.props.onSubmit) {
			try {
				await this.props.onSubmit(this.state.localForm);
			} catch {
				/* 提交失败的错误由 store 统一呈现，这里不额外处理 */
			}
		}
	}

	async handleEmailBlur(email) {
		if (!email || !this.props.adminEmail) return;
		if (email.trim() === this.props.adminEmail) {
			// Check local storage
			if (auth.hasToken()) {
				// Already valid
				return;
			}
			// Show modal
			this.showAuthModal();
		}
	}

	showAuthModal() {
		// Create modal container if not exists
		let modalContainer = this.elements.root.querySelector('.litecwd-modal-container');
		if (!modalContainer) {
			modalContainer = document.createElement('div');
			modalContainer.className = 'litecwd-modal-container';
			this.elements.root.appendChild(modalContainer);
		}

		this.modal = new AdminAuthModal(modalContainer, {
			onCancel: () => {
				this.modal.destroy();
				this.modal = null;
			},
			onSubmit: async (key) => {
				if (this.props.onVerifyAdmin) {
					await this.props.onVerifyAdmin(key);
					auth.saveToken(key);
					this.modal.destroy();
					this.modal = null;
				}
			},
			t: this.t
		});
		this.modal.render();
	}

	destroy() {
		super.destroy();
	}
}
