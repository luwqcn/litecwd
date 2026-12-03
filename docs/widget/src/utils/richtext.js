/**
 * 富文本输入框工具。
 *
 * 评论框用 contenteditable 而不是 textarea：表情是真正的 <img> 节点，
 * 排版和普通文字一致，不会出现「看得见图标、光标却按 HTML 源码长度走」的
 * 错位（textarea 里塞 HTML 源码就是这个毛病）。
 *
 * 对外仍然读写字符串，提交值依旧是
 * `<img class="tk-owo-emotion" src="..." alt="..." title="..." />`，
 * 后端和历史评论不受影响。
 */

/** 只认 class 里带 tk-owo-emotion 的 img，其余标签一律当文本 */
const EMOTION_TAG_RE = /<img\b[^>]*\bclass\s*=\s*"[^"]*\btk-owo-emotion\b[^"]*"[^>]*>/gi;

/** 光标占位用的零宽空格，读写时都要剔除 */
const ZERO_WIDTH = '\u200b';

export function escapeHtmlText(text) {
	return String(text)
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;');
}

export function escapeHtmlAttribute(text) {
	return String(text)
		.replace(/"/g, '&quot;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;');
}

function decodeHtmlAttribute(text) {
	return String(text)
		.replace(/&quot;/g, '"')
		.replace(/&#39;/g, "'")
		.replace(/&lt;/g, '<')
		.replace(/&gt;/g, '>')
		.replace(/&amp;/g, '&');
}

/**
 * 创建一个表情图片节点。
 *
 * @param {string} url - 图片地址
 * @param {string} label - 名称（alt/title）
 * @returns {HTMLImageElement}
 */
export function createEmotionImage(url, label) {
	const img = document.createElement('img');
	img.className = 'tk-owo-emotion';
	img.setAttribute('src', url);
	img.setAttribute('alt', label || '');
	img.setAttribute('title', label || '');
	img.setAttribute('draggable', 'false');
	return img;
}

/**
 * 把存下来的 HTML 填进编辑器。
 *
 * @param {HTMLElement} root - contenteditable 容器
 * @param {string} html - 含有表情 img 的内容
 */
export function setRichContent(root, html) {
	const source = html == null ? '' : String(html);
	root.textContent = '';

	const appendText = (text) => {
		if (!text) {
			return;
		}
		root.appendChild(document.createTextNode(text));
	};

	let cursor = 0;
	EMOTION_TAG_RE.lastIndex = 0;
	let match = EMOTION_TAG_RE.exec(source);
	while (match) {
		appendText(source.slice(cursor, match.index));

		const tag = match[0];
		const srcMatch = /\bsrc\s*=\s*"([^"]*)"/i.exec(tag);
		const altMatch = /\balt\s*=\s*"([^"]*)"/i.exec(tag);
		if (srcMatch) {
			root.appendChild(createEmotionImage(
				decodeHtmlAttribute(srcMatch[1]),
				decodeHtmlAttribute(altMatch ? altMatch[1] : ''),
			));
		} else {
			appendText(tag);
		}

		cursor = match.index + tag.length;
		match = EMOTION_TAG_RE.exec(source);
	}
	appendText(source.slice(cursor));
}

/**
 * 读回编辑器内容。浏览器可能会塞 <div>/<p>/<br>，统一收敛成 \n。
 *
 * @param {HTMLElement} root - contenteditable 容器
 * @returns {string}
 */
export function readRichContent(root) {
	if (!root) {
		return '';
	}

	let out = '';
	root.childNodes.forEach((node) => {
		if (node.nodeType === 3) {
			out += (node.nodeValue || '').split(ZERO_WIDTH).join('');
			return;
		}
		if (node.nodeType !== 1) {
			return;
		}

		const tag = node.tagName;
		if (tag === 'IMG' && node.classList.contains('tk-owo-emotion')) {
			const src = node.getAttribute('src') || '';
			const alt = node.getAttribute('alt') || '';
			out += `<img class="tk-owo-emotion" src="${escapeHtmlAttribute(src)}"`
				+ ` alt="${escapeHtmlAttribute(alt)}" title="${escapeHtmlAttribute(alt)}" />`;
		} else if (tag === 'BR') {
			out += '\n';
		} else if (tag === 'DIV' || tag === 'P') {
			const inner = readRichContent(node);
			out += inner ? `\n${inner}` : '\n';
		} else {
			out += readRichContent(node);
		}
	});

	// 浏览器常在末尾补一个换行，剪掉；&nbsp; 当普通空格
	return out.replace(/\u00a0/g, ' ').replace(/\n+$/, '');
}

/**
 * 内容是否为空。
 *
 * @param {HTMLElement} root - contenteditable 容器
 * @returns {boolean}
 */
export function isRichContentEmpty(root) {
	return readRichContent(root).trim() === '';
}

/** 取当前选区，环境不支持时返回 null */
function currentSelection() {
	try {
		return typeof window.getSelection === 'function' ? window.getSelection() : null;
	} catch {
		return null;
	}
}

/** 新建 range，环境不支持时返回 null */
function newRange() {
	try {
		return typeof document.createRange === 'function' ? document.createRange() : null;
	} catch {
		return null;
	}
}

/**
 * 把光标放到末尾。
 *
 * @param {HTMLElement} root - contenteditable 容器
 */
export function placeCaretAtEnd(root) {
	const range = newRange();
	const selection = currentSelection();
	if (!range || !selection) {
		return;
	}
	range.selectNodeContents(root);
	range.collapse(false);
	selection.removeAllRanges();
	selection.addRange(range);
}

/**
 * 记下当前光标位置，供失焦后还原。
 *
 * @param {HTMLElement} root - contenteditable 容器
 * @returns {Range|null}
 */
export function captureCaret(root) {
	const selection = currentSelection();
	if (!selection || !selection.rangeCount || !root) {
		return null;
	}
	const range = selection.getRangeAt(0);
	return root.contains(range.commonAncestorContainer) ? range.cloneRange() : null;
}

/**
 * 还原光标；位置失效就落到末尾。
 *
 * @param {HTMLElement} root - contenteditable 容器
 * @param {Range|null} range - captureCaret 存下的位置
 */
export function restoreCaret(root, range) {
	root.focus();
	const selection = currentSelection();
	if (!selection) {
		return;
	}
	if (range && root.contains(range.startContainer)) {
		selection.removeAllRanges();
		selection.addRange(range);
		return;
	}
	placeCaretAtEnd(root);
}

function caretRange(root) {
	const selection = currentSelection();
	if (!selection || !selection.rangeCount) {
		return null;
	}
	const range = selection.getRangeAt(0);
	if (!root.contains(range.commonAncestorContainer)) {
		return null;
	}
	return range;
}

/**
 * 在光标处插入一个节点（表情图片走这里）。
 *
 * @param {HTMLElement} root - contenteditable 容器
 * @param {Node} node - 待插入节点
 */
export function insertNodeAtCaret(root, node) {
	root.focus();

	const range = caretRange(root);
	if (!range) {
		root.appendChild(node);
		root.appendChild(document.createTextNode(ZERO_WIDTH));
		placeCaretAtEnd(root);
		return;
	}

	range.deleteContents();
	range.insertNode(node);

	// 图片后面留个零宽空格，光标才能停在它后面继续输入（读写时会剔除）
	const spacer = document.createTextNode(ZERO_WIDTH);
	node.parentNode.insertBefore(spacer, node.nextSibling);

	const next = newRange();
	const selection = currentSelection();
	if (next && selection) {
		next.setStart(spacer, 1);
		next.collapse(true);
		selection.removeAllRanges();
		selection.addRange(next);
	}
}

/**
 * 在光标处插入纯文本。
 *
 * @param {HTMLElement} root - contenteditable 容器
 * @param {string} text - 文本（可含 \n）
 */
export function insertTextAtCaret(root, text) {
	insertNodeAtCaret(root, document.createTextNode(text));
}

/**
 * 维护 placeholder：空的时候挂 data-empty，供 CSS 显示提示文字。
 *
 * @param {HTMLElement} root - contenteditable 容器
 * @returns {boolean} 是否为空
 */
export function refreshRichEmptyState(root) {
	if (!root) {
		return true;
	}
	const empty = isRichContentEmpty(root);
	if (empty) {
		// 浏览器常在末尾留 <br> 占位，会让空框多出一行
		while (root.lastChild && root.lastChild.nodeType === 1 && root.lastChild.tagName === 'BR') {
			root.removeChild(root.lastChild);
		}
		root.setAttribute('data-empty', 'true');
	} else {
		root.removeAttribute('data-empty');
	}
	return empty;
}
