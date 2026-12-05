/**
 * 表情选择器组件。
 */

import { Component } from './Component.js';

export class EmotionPicker extends Component {
	/**
	 * @param {HTMLElement|string} container - 容器元素或选择器
	 * @param {Object} props - 组件属性
	 * @param {Array} props.groups - 表情分组
	 * @param {Function} props.onSelect - 选择表情回调
	 * @param {Function} props.t - 翻译函数
	 */
	constructor(container, props = {}) {
		super(container, props);
		this.t = props.t || ((key) => key);
		this.state = {
			open: false,
			activeGroup: props.groups?.[0]?.name || '',
		};
		this.outsideHandler = null;
	}

	render() {
		const groups = Array.isArray(this.props.groups) ? this.props.groups : [];
		if (!groups.length) {
			this.elements.root = null;
			return;
		}

		const activeGroup = groups.find((group) => group.name === this.state.activeGroup) || groups[0];
		this.state.activeGroup = activeGroup.name;

		const root = this.createElement('div', {
			className: 'litecwd-emotion-picker',
			children: [
				this.createElement('button', {
					className: 'litecwd-emotion-trigger',
					attributes: {
						type: 'button',
						title: this.t('emotion'),
						'aria-label': this.t('emotion'),
						'aria-expanded': this.state.open ? 'true' : 'false',
						onClick: () => this.toggle(),
					},
					children: [this.createTriggerIcon()],
				}),
				...(this.state.open
					? [
							this.createElement('div', {
								className: 'litecwd-emotion-popover',
								children: [
									this.createElement('div', {
										className: 'litecwd-emotion-tabs',
										children: groups.map((group) =>
											this.createElement('button', {
												className: `litecwd-emotion-tab ${group.name === activeGroup.name ? 'litecwd-emotion-tab-active' : ''}`,
												attributes: {
													type: 'button',
													onClick: () => this.setActiveGroup(group.name),
												},
												text: group.name,
											})
										),
									}),
									this.createElement('div', {
										className: `litecwd-emotion-grid litecwd-emotion-grid-${activeGroup.type}`,
										children: activeGroup.items.map((item) => this.createEmotionButton(item)),
									}),
								],
							}),
						]
					: []),
			],
		});

		this.elements.root = root;
		this.empty(this.container);
		this.container.appendChild(root);

		// 面板开着的时候，点面板外面任何地方都收起
		if (this.state.open) {
			this.bindOutsideClick();
		} else {
			this.unbindOutsideClick();
		}
	}

	/**
	 * 监听外部点击（捕获阶段，先于业务点击）。
	 */
	bindOutsideClick() {
		this.unbindOutsideClick();
		this.outsideHandler = (event) => {
			const root = this.elements.root;
			if (!root) {
				return;
			}
			// 组件在 Shadow DOM 里，target 会被重定向，必须走 composedPath
			const path = typeof event.composedPath === 'function' ? event.composedPath() : [];
			const inside = path.length ? path.includes(root) : root.contains(event.target);
			if (inside) {
				return;
			}
			this.close();
		};
		document.addEventListener('pointerdown', this.outsideHandler, true);
	}

	unbindOutsideClick() {
		if (this.outsideHandler) {
			document.removeEventListener('pointerdown', this.outsideHandler, true);
			this.outsideHandler = null;
		}
	}

	/**
	 * 收起面板。
	 */
	close() {
		if (!this.state.open) {
			return;
		}
		this.state.open = false;
		this.render();
	}

	destroy() {
		this.unbindOutsideClick();
		super.destroy();
	}

	/**
	 * 创建表情触发按钮图标。
	 *
	 * @returns {SVGElement}
	 */
	createTriggerIcon() {
		return this.createElement('svg', {
			className: 'litecwd-emotion-trigger-icon',
			attributes: {
				viewBox: '0 0 24 24',
				'aria-hidden': 'true',
			},
			children: [
				this.createElement('circle', {
					attributes: {
						cx: '12',
						cy: '12',
						r: '9',
						fill: 'none',
						stroke: 'currentColor',
						'stroke-width': '1.8',
					},
				}),
				this.createElement('circle', {
					attributes: {
						cx: '9',
						cy: '10',
						r: '1.2',
						fill: 'currentColor',
					},
				}),
				this.createElement('circle', {
					attributes: {
						cx: '15',
						cy: '10',
						r: '1.2',
						fill: 'currentColor',
					},
				}),
				this.createElement('path', {
					attributes: {
						d: 'M8 14.5c1 1.6 2.3 2.4 4 2.4s3-.8 4-2.4',
						fill: 'none',
						stroke: 'currentColor',
						'stroke-width': '1.8',
						'stroke-linecap': 'round',
					},
				}),
			],
		});
	}

	/**
	 * 创建单个表情按钮。
	 *
	 * @param {Object} item - 表情项
	 * @returns {HTMLElement}
	 */
	createEmotionButton(item) {
		return this.createElement('button', {
			className: 'litecwd-emotion-item',
			attributes: {
				type: 'button',
				title: item.label,
				onClick: () => this.select(item),
			},
			children: [
				item.type === 'image'
					? this.createElement('img', {
							className: 'litecwd-emotion-image',
							attributes: {
								src: item.url,
								alt: item.label,
								loading: 'lazy',
							},
						})
					: this.createTextElement(
							'span',
							item.icon,
							item.type === 'emoji'
								? 'litecwd-emotion-text litecwd-emotion-emoji'
								: 'litecwd-emotion-text',
						),
			],
		});
	}

	toggle() {
		this.state.open = !this.state.open;
		this.render();
	}

	setActiveGroup(name) {
		this.state.activeGroup = name;
		this.render();
	}

	select(item) {
		if (this.props.onSelect) {
			this.props.onSelect(item);
		}
		this.state.open = false;
		this.render();
	}
}
