;;; build-docs.el --- LiteCWD 文档站构建（ox-publish 自建） -*- lexical-binding: t; -*-

;;; Commentary:

;; 把 docs/ 下的 .org 导出成静态站到 docs/dist/。
;; 站点壳（导航、侧栏、TOC、上下篇、搜索索引、sitemap）都在这里生成。
;;
;; 用法：emacs --batch -l docs/scripts/build-docs.el -f docs-build
;;
;; 注意：org 9.8 把强调标记的边界字符写死在 `org-element--parse-generic-emphasis'
;; 里，只认 ASCII 空白与 `- ( ' " { . , ; : ! ? ) } \ [ '。全角标点不在允许集内，
;; 于是「，*粗体*。」这类中文排版会原样输出。改 `org-emphasis-regexp-components'
;; 无效（那个变量在新版只影响旧的 font-lock 路径）。导出前由
;; `docs--preprocess-emphasis' 把这类标记换成内联 HTML 规避。

;;; Code:

(require 'ox-publish)
(require 'subr-x)
(require 'seq)
(require 'json)

(defconst docs-repo-root
  (or (locate-dominating-file (or load-file-name buffer-file-name) ".git")
      default-directory)
  "仓库根目录。")

(defconst docs-src-dir (expand-file-name "docs/" docs-repo-root))
(defconst docs-out-dir (expand-file-name "docs/dist/" docs-repo-root))
(defconst docs-site-url "https://docs.litecwd.luwq.cn")
(defconst docs-gh-edit "https://github.com/luwqcn/litecwd/blob/main/docs/")
(defconst docs-gh-repo "https://github.com/luwqcn/litecwd")

;;; 评论区：文档站自己也用 LiteCWD，和博客一个后端，靠 siteId 与博客分开。
(defconst docs-comments-api "https://litecwd.weiqiang.org")
(defconst docs-comments-site "docs")
(defconst docs-widget-dist (expand-file-name "docs/widget/dist/litecwd.js" docs-repo-root)
  "评论组件构建产物。在就拷进 assets/，文档页才有得加载。")

(defconst docs-skip-dirs '("dist" "widget" "scripts" "assets" "node_modules"
                           ".vitepress" "public" "cache"))

;;; ---------------------------------------------------------------- 站点结构

(defconst docs-nav
  '(("指南" "guide/" "/guide/getting-started.html")
    ("功能" "function/" "/function/admin-panel.html")
    ("API" "api/" "/api/overview.html")
    ("更新记录" "guide/changelog" "/guide/changelog.html")))

(defconst docs-sidebar
  '(("快速开始"
     ("guide/getting-started" "项目介绍")
     ("guide/backend-config" "后端配置")
     ("guide/frontend-config" "前端配置")
     ("guide/update-version" "更新部署")
     ("guide/changelog" "更新记录"))
    ("功能"
     ("function/admin-panel" "后台设置")
     ("function/email-reminder" "邮箱提醒")
     ("function/telegram-notify" "Telegram 通知")
     ("function/security-settings" "安全设置")
     ("function/feature-settings" "功能开关")
     ("function/data-statistics" "数据看板")
     ("function/data-migration" "数据管理"))
    ("配置"
     ("config/site-isolation" "站点隔离")
     ("config/views-display" "页面浏览量"))
    ("API 文档"
     ("api/overview" "概览")
     ("api/public/comments" "留言接口")
     ("api/public/config" "配置接口")
     ("api/public/auth" "身份验证")
     ("api/public/analytics" "访问统计")
     ("api/admin" "管理端概览")
     ("api/admin/auth" "身份认证")
     ("api/admin/comments" "留言管理")
     ("api/admin/settings" "留言设置")
     ("api/admin/feature-settings" "功能设置")
     ("api/admin/email-notify" "邮件通知")
     ("api/admin/telegram-notify" "Telegram 通知")
     ("api/admin/s3-backup" "S3 备份")
     ("api/admin/stats" "留言统计")
     ("api/admin/sites" "站点管理")
     ("api/admin/analytics" "访问统计")
     ("api/admin/data-migration" "数据管理"))
    ("其它"
     ("common-problems" "常见问题")
     ("guide/feedback" "反馈"))))

;;; ---------------------------------------------------------------- 工具函数

(defun docs--h (s)
  "把 S 转义成 HTML 文本。"
  (if (null s)
      ""
    (let ((x (string-trim s)))
      (setq x (replace-regexp-in-string "&" "&amp;" x t t))
      (setq x (replace-regexp-in-string "<" "&lt;" x t t))
      (setq x (replace-regexp-in-string ">" "&gt;" x t t))
      (setq x (replace-regexp-in-string "\"" "&quot;" x t t))
      x)))

(defun docs--file-rel (file)
  "FILE 相对 docs 源目录的路径，去掉 .org 后缀。"
  (string-remove-suffix ".org" (file-relative-name file docs-src-dir)))

(defun docs--flat-pages ()
  "把侧栏展平成一串 (rel title)，顺序即阅读顺序。"
  (let (acc)
    (dolist (group docs-sidebar)
      (dolist (item (cdr group))
        (push item acc)))
    (nreverse acc)))

(defun docs--org-files ()
  "列出所有要导出的 .org（index.org 排最前）。"
  (let ((files
         (seq-filter
          (lambda (f)
            (let ((rel (file-relative-name f docs-src-dir)))
              (not (seq-some (lambda (d) (string-prefix-p (concat d "/") rel))
                             docs-skip-dirs))))
          (directory-files-recursively docs-src-dir "\\.org\\'"))))
    (sort files
          (lambda (a b)
            (let ((ra (docs--file-rel a)) (rb (docs--file-rel b)))
              (cond ((string= ra "index") t)
                    ((string= rb "index") nil)
                    (t (string< ra rb))))))))

(defun docs--buffer-meta (key)
  "从当前 buffer 取 #+KEY 的值。"
  (save-excursion
    (goto-char (point-min))
    (when (re-search-forward
           (format "^#\\+%s:[ \t]*\\(.*\\)$" (regexp-quote key)) nil t)
      (string-trim (match-string 1)))))

;;; ------------------------------------------------------ 导出前预处理

(defun docs--preprocess-emphasis ()
  "把紧跟中文/标点的 *粗体* 与 =代码= 换成内联 HTML。

只处理「标记两侧都紧贴非空白字符」的情况——正是 org 认不出、而中文里最常见
的写法。标记旁边有空格的行 org 自己能认，交给它，避免重复处理。"
  (save-excursion
    (goto-char (point-min))
    (let ((in-block nil))
      (while (not (eobp))
        (cond
         ((looking-at "^[ \t]*#\\+\\(?:begin\\|end\\)_\\(?:src\\|example\\|export\\|quote\\|verse\\)\\>")
          (setq in-block (not in-block)))
         (in-block nil)
         ((looking-at "^\\*+ ") nil)
         ((looking-at "^[ \t]*#\\+") nil)
         (t (docs--fix-line-emphasis)))
        (forward-line 1)))))

(defun docs--fix-line-emphasis ()
  "处理当前行里的中文边界强调标记。"
  (let* ((beg (line-beginning-position))
         (end (line-end-position))
         (line (buffer-substring-no-properties beg end))
         (new (docs--emph-string line)))
    (unless (string= line new)
      (goto-char beg)
      (delete-region beg end)
      (insert new))))

(defun docs--emph-string (s)
  "把字符串 S 中中文边界的强调标记转成内联 HTML。

只处理 org 一定会失败的两类：① 粗体两侧紧贴非空白字符；② 行内代码的闭
`=` 后面跟着非 ASCII 标点（全角括号、逗号、句号等）。后者必须连边界一起
判断，否则表格里的 `=中文=（=zh-CN=）` 会把闭标记当成开标记。"
  (let ((codes nil))
    ;; 先摘出 =代码=，避免其中星号被当成粗体。
    ;; 用 append 而不是 push：索引要与出现顺序一致，push 是前插，三个以上就串位了。
    ;; 跑多轮：连续出现的 `=a=、=b=` 里，后一段的前置字符会被上一次匹配吃掉，
    ;; 占位符 \x00 也放进前置集，第二轮才接得上。行尾（$）同样算合法收尾。
    (let ((round 0) (prev nil))
      (while (and (< round 4) (not (string= prev s)))
        (setq prev s)
        (setq s (replace-regexp-in-string
                 "\\(^\\|[ \t（，。、；：！？「」『』【】《》,.;:!?()\x00]\\)=\\([^= \t\n][^=\n]*?\\)=\\([^.,;:!?'\")}\\[\\-]\\|$\\)"
                 (lambda (m)
                   (setq codes (append codes (list (match-string 2 m))))
                   (concat (match-string 1 m)
                           (format "\x00%d\x00" (1- (length codes)))
                           (match-string 3 m)))
                 s t t))
        (setq round (1+ round))))
    ;; ① 开标记紧贴中文（`目前*没有发布到 npm*=...` 这种最常见）。
    ;; 强调内容允许含空格，但不能含星号，所以不会跨到下一对标记去。
    (setq s (replace-regexp-in-string
             "\\([[:multibyte:]]\\)\\*\\([^*\n]+\\)\\*"
             "\\1@@html:<strong>\\2</strong>@@"
             s t))
    ;; ② 标记前是行首或空白，后面紧跟非空白字符或行尾。
    ;; 列表项 `- *粗体*：说明`、`- *粗体*紧跟汉字` 都是这种，此前全部原样输出星号。
    ;; 中间不含空白、闭标记后不能是空格，`2 * 3` 这类算式不会被误判。
    (setq s (replace-regexp-in-string
             "\\(^\\|[ \t]\\)\\*\\([^ \t*\n=][^*\n=]*?\\)\\*\\([^ \t*]\\|$\\)"
             "\\1@@html:<strong>\\2</strong>@@\\3"
             s t))
    ;; 还原代码：手工拼接，不走 replace-match——
    ;; 它会把替换文本里的反斜杠当转义，代码里的 \| 之类会报错或串位。
    (let ((start 0) (out ""))
      (while (string-match "\x00\\([0-9]+\\)\x00" s start)
        (setq out (concat out
                          (substring s start (match-beginning 0))
                          (format "@@html:<code>%s</code>@@"
                                  (nth (string-to-number (match-string 1 s)) codes))))
        (setq start (match-end 0)))
      (setq s (concat out (substring s start))))
    s))

(defun docs--assign-ids ()
  "给每个标题写稳定的 CUSTOM_ID，供 TOC 锚点使用。"
  (let ((n 0))
    (org-map-entries
     (lambda ()
       (setq n (1+ n))
       (unless (org-entry-get nil "CUSTOM_ID")
         (org-entry-put nil "CUSTOM_ID" (format "sec-%d" n))))
     nil 'file)))

(defun docs--toc-html ()
  "根据当前 buffer 的标题生成右侧目录。"
  (let ((items
         (org-element-map (org-element-parse-buffer) 'headline
           (lambda (h)
             (let ((lvl (org-element-property :level h)))
               (when (<= lvl 2)
                 (list lvl
                       (org-element-property :raw-value h)
                       (or (org-element-property :CUSTOM_ID h) ""))))))))
    (if (null items)
        ""
      (concat "<nav class=\"page-toc\"><div class=\"toc-title\">本页目录</div><ul>"
              (mapconcat
               (lambda (it)
                 (format "<li class=\"toc-l%d\"><a href=\"#%s\">%s</a></li>"
                         (nth 0 it) (docs--h (nth 2 it)) (docs--h (nth 1 it))))
               items "")
              "</ul></nav>"))))

;;; ------------------------------------------------------------ 站点部件

(defun docs--sidebar-html (current)
  "生成侧栏，CURRENT 是当前页面的 rel 路径。"
  (concat
   "<aside class=\"sidebar\" id=\"sidebar\"><nav class=\"sidebar-nav\">"
   (mapconcat
    (lambda (group)
      (concat
       "<div class=\"nav-group\">"
       "<div class=\"nav-title\">" (docs--h (car group)) "</div>"
       (mapconcat
        (lambda (item)
          (format "<a class=\"nav-link%s\" href=\"/%s.html\">%s</a>"
                  (if (string= (car item) current) " active" "")
                  (car item) (docs--h (cadr item))))
        (cdr group) "")
       "</div>"))
    docs-sidebar "")
   "</nav></aside>"))

(defun docs--pager-html (rel)
  "上一篇 / 下一篇。"
  (let* ((pages (docs--flat-pages))
         (idx (seq-position pages rel (lambda (a b) (string= (car a) b)))))
    (if (null idx)
        ""
      (concat "<nav class=\"pager\">"
              (let ((prev (and (> idx 0) (nth (1- idx) pages))))
                (if prev
                    (format "<a class=\"pager-prev\" href=\"/%s.html\"><span>上一篇</span>%s</a>"
                            (car prev) (docs--h (cadr prev)))
                  "<span></span>"))
              (let ((next (and (< (1+ idx) (length pages)) (nth (1+ idx) pages))))
                (if next
                    (format "<a class=\"pager-next\" href=\"/%s.html\"><span>下一篇</span>%s</a>"
                            (car next) (docs--h (cadr next)))
                  "<span></span>"))
              "</nav>"))))

(defun docs--nav-html (rel)
  "顶部导航，REL 用于高亮当前栏目。"
  (mapconcat
   (lambda (item)
     (format "<a class=\"%s\" href=\"%s\">%s</a>"
             (if (and rel (string-prefix-p (nth 1 item) rel)) "active" "")
             (nth 2 item) (docs--h (nth 0 item))))
   docs-nav ""))

(defun docs--topbar-html (rel)
  "顶部栏，REL 用于高亮导航。"
  (concat
   "<header class=\"topbar\">"
   "<button class=\"menu-btn\" id=\"menu-toggle\" type=\"button\" aria-label=\"菜单\">☰</button>"
   "<a class=\"brand\" href=\"/\">Lite<span>CWD</span><em>文档</em></a>"
   "<nav class=\"topnav\">" (docs--nav-html rel) "</nav>"
   "<div class=\"topbar-actions\">"
   "<button class=\"icon-btn\" id=\"search-open\" type=\"button\" aria-label=\"搜索\">"
   "<span class=\"icon-btn-text\">搜索</span><kbd>/</kbd></button>"
   "<button class=\"icon-btn\" id=\"theme-toggle\" type=\"button\" aria-label=\"切换主题\">◐</button>"
   (format "<a class=\"icon-btn gh\" href=\"%s\" aria-label=\"GitHub\">GitHub</a>" docs-gh-repo)
   "</div></header>"))

(defun docs--docmeta-html (rel)
  "正文末尾的辅助信息。"
  (format
   "<div class=\"doc-meta\"><a href=\"%s%s.org\" target=\"_blank\" rel=\"noopener\">在 GitHub 上编辑此页</a></div>"
   docs-gh-edit rel))

(defun docs--widget-stamp ()
  "组件产物的内容指纹（md5 前 8 位），拼进 ?v= 躲开静态资源的强缓存。"
  (when (file-exists-p docs-widget-dist)
    (with-temp-buffer
      (set-buffer-multibyte nil)
      (insert-file-contents-literally docs-widget-dist)
      (substring (secure-hash 'md5 (current-buffer)) 0 8))))

(defun docs--comments-html (rel)
  "正文末尾的评论区。REL 是去掉 .org 的页面路径，同时当 postSlug 用。"
  (let ((stamp (docs--widget-stamp)))
    (concat
     "<section class=\"doc-comments\" id=\"comments\" aria-label=\"评论\">\n"
     "<h2 class=\"doc-comments-title\">评论</h2>\n"
     "<p class=\"doc-comments-hint\">读到这里有想法？可以直接写下来，"
     "也欢迎到 <a href=\"" docs-gh-repo "\">GitHub</a> 提 issue。</p>\n"
     (format (concat "<div class=\"doc-comments-body\" id=\"doc-comments\""
                     " data-slug=\"/%s\" data-api=\"%s\""
                     " data-site=\"%s\""
                     " data-src=\"/assets/litecwd.js%s\"></div>\n")
             rel docs-comments-api docs-comments-site
             (if stamp (concat "?v=" stamp) ""))
     "</section>\n")))

(defun docs--head (title desc canonical &optional with-code with-comments)
  "公共 head。
WITH-CODE 为真才带 highlight.css —— 配色表只服务代码块，没代码的页面不必多一个请求。
WITH-COMMENTS 为真时提前跟评论 API 建连，省掉滚到评论区才握手的一次往返。"
  (concat
   "<meta charset=\"utf-8\">\n"
   "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n"
   (format "<title>%s</title>\n" (docs--h title))
   (format "<meta name=\"description\" content=\"%s\">\n" (docs--h desc))
   (when canonical
     (format "<link rel=\"canonical\" href=\"%s\">\n" canonical))
   "<link rel=\"icon\" href=\"/icon.png\">\n"
   (when with-comments
     (format "<link rel=\"preconnect\" href=\"%s\" crossorigin>\n" docs-comments-api))
   "<script>(function(){try{var t=localStorage.getItem('litecwd-docs-theme')||'auto';"
   "var d=t==='auto'?(window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):t;"
   "document.documentElement.setAttribute('data-theme',d)}catch(e){}})()</script>\n"
   "<link rel=\"stylesheet\" href=\"/assets/docs.css\">\n"
   (when with-code
     "<link rel=\"stylesheet\" href=\"/assets/highlight.css\">\n")))

(defun docs--scripts (&optional with-code with-comments)
  "公共脚本。
WITH-CODE 为真才加载 highlight.js（精简构建，约 50 KB，只注册文档用到的语言）。
WITH-COMMENTS 为真才加载评论区引导脚本 —— 首页与 404 没有评论区，不必带。
没代码的页面（首页、404、少数说明页）省下这次下载与解析。"
  (concat
   (when with-code
     "<script src=\"/assets/highlight.min.js\" defer></script>\n")
   "<script src=\"/assets/app.js\" defer></script>\n"
   (when with-comments
     "<script src=\"/assets/comments.js\" defer></script>\n")))

(defun docs--search-modal ()
  "搜索浮层（每页都带）。"
  (concat
   "<div class=\"search-mask\" id=\"search-mask\" hidden></div>\n"
   "<div class=\"search-box\" id=\"search-box\" hidden>"
   "<input id=\"search-input\" type=\"search\" placeholder=\"搜索文档…\" autocomplete=\"off\" spellcheck=\"false\">"
   "<div class=\"search-results\" id=\"search-results\"></div>"
   "<div class=\"search-hint\">↑↓ 选择 · Enter 打开 · Esc 关闭</div>"
   "</div>\n"))

(defun docs--page (meta body toc)
  "套上文档页骨架。META 是 alist（title/desc/rel），BODY 正文，TOC 右侧目录。"
  (let* ((title (alist-get 'title meta))
         (desc (or (alist-get 'desc meta) "LiteCWD 留言系统文档"))
         (rel (alist-get 'rel meta))
         (has-code (and (stringp body) (string-match-p "class=\"src src-" body)))
         (canonical (format "%s/%s.html" docs-site-url rel)))
    (concat
     "<!DOCTYPE html>\n<html lang=\"zh-CN\">\n<head>\n"
     (docs--head (format "%s · LiteCWD 文档" title) desc canonical has-code t)
     "</head>\n<body>\n"
     (docs--topbar-html rel)
     "<div class=\"layout\">\n"
     (docs--sidebar-html rel)
     "<main class=\"doc-main\">\n"
     "<article class=\"doc-content\">\n" body "\n</article>\n"
     (if (string-empty-p toc)
         ""
       (concat "<aside class=\"page-toc-wrap\">" toc "</aside>\n"))
     (docs--docmeta-html rel)
     (docs--pager-html rel)
     (docs--comments-html rel)
     "<footer class=\"doc-footer\">"
     "<p>LiteCWD 是基于 <a href=\"https://cwd.js.org\">CWD</a> 的精简修改版，部署于 Cloudflare Workers 与全球边缘网络。</p>"
     "<p class=\"muted\">Copyright © 2026 · <a href=\"" docs-site-url "\">docs.litecwd.luwq.cn</a></p>"
     "</footer>\n"
     "</main>\n</div>\n"
     (docs--search-modal)
     (docs--scripts has-code t)
     "</body>\n</html>\n")))

(defun docs--page-home (meta body)
  "首页骨架：没有侧栏与 TOC。"
  (let ((title (alist-get 'title meta))
        (desc (or (alist-get 'desc meta) "LiteCWD 留言系统文档")))
    (concat
     "<!DOCTYPE html>\n<html lang=\"zh-CN\">\n<head>\n"
     (docs--head title desc (format "%s/" docs-site-url))
     "</head>\n<body class=\"page-home\">\n"
     "<header class=\"topbar\">"
     "<a class=\"brand\" href=\"/\">Lite<span>CWD</span><em>文档</em></a>"
     "<nav class=\"topnav\">" (docs--nav-html nil) "</nav>"
     "<div class=\"topbar-actions\">"
     "<button class=\"icon-btn\" id=\"search-open\" type=\"button\" aria-label=\"搜索\">"
     "<span class=\"icon-btn-text\">搜索</span><kbd>/</kbd></button>"
     "<button class=\"icon-btn\" id=\"theme-toggle\" type=\"button\" aria-label=\"切换主题\">◐</button>"
     (format "<a class=\"icon-btn gh\" href=\"%s\" aria-label=\"GitHub\">GitHub</a>" docs-gh-repo)
     "</div></header>\n"
     "<main class=\"home-main\">\n" body "\n</main>\n"
     "<footer class=\"home-footer\">"
     "<p>LiteCWD 是基于 <a href=\"https://cwd.js.org\">CWD</a> 的精简修改版，部署于 Cloudflare Workers 与全球边缘网络。</p>"
     "<p class=\"muted\">Copyright © 2026 · <a href=\"" docs-site-url "\">docs.litecwd.luwq.cn</a> · "
     "<a href=\"" docs-gh-repo "\">GitHub</a></p>"
     "</footer>\n"
     (docs--search-modal)
     (docs--scripts)
     "</body>\n</html>\n")))

;;; ------------------------------------------------------------ 单页导出

(defun docs--export (org-file)
  "导出 ORG-FILE，返回 alist（title/desc/body/toc）。"
  (with-temp-buffer
    (insert-file-contents org-file)
    (org-mode)
    (setq buffer-file-name org-file)
    (let* ((title (or (docs--buffer-meta "TITLE")
                      (file-name-nondirectory (string-remove-suffix ".org" org-file))))
           (desc (docs--buffer-meta "DESCRIPTION"))
           (org-export-with-toc nil)
           (org-export-with-section-numbers nil)
           (org-html-postamble nil)
           (org-html-doctype "html5")
           (org-html-head-include-default-style nil)
           (org-html-head-include-scripts nil)
           (org-html-validation-link nil)
           ;; 必须是字符串：设成 nil 时 Org 会把 "nil" 原样写进标签名（<nil …>），
           ;; 浏览器按未知行内元素处理，段落边距会跟着塌。
           (org-html-container-element "div")
           (org-html-self-link-headlines nil)
           (org-export-with-broken-links 'mark)
           (org-export-preserve-breaks nil))
      (docs--assign-ids)
      (docs--preprocess-emphasis)
      (let ((body (org-export-as 'html nil nil t))
            (toc (docs--toc-html)))
        (list (cons 'title title)
              (cons 'desc desc)
              (cons 'body body)
              (cons 'toc toc))))))

(defun docs--write (path content)
  (make-directory (file-name-directory path) t)
  (with-temp-buffer
    (insert content)
    (write-region (point-min) (point-max) path nil nil)))

(defun docs--plain-text (html)
  "粗暴地把 HTML 变纯文本，供搜索索引使用。"
  (let ((s html))
    (setq s (replace-regexp-in-string "<script[^>]*>.*?</script>" " " s))
    (setq s (replace-regexp-in-string "<style[^>]*>.*?</style>" " " s))
    (setq s (replace-regexp-in-string "<[^>]+>" " " s))
    (setq s (replace-regexp-in-string "&nbsp;" " " s t t))
    (setq s (replace-regexp-in-string "&amp;" "&" s t t))
    (setq s (replace-regexp-in-string "&lt;" "<" s t t))
    (setq s (replace-regexp-in-string "&gt;" ">" s t t))
    (setq s (replace-regexp-in-string "&quot;" "\"" s t t))
    (setq s (replace-regexp-in-string "[ \t\n]+" " " s))
    (string-trim s)))

(defun docs--publish-one (org-file)
  "导出单个 ORG-FILE，返回索引条目。"
  (let* ((rel (docs--file-rel org-file))
         (data (docs--export org-file))
         (title (alist-get 'title data))
         (desc (alist-get 'desc data))
         (body (alist-get 'body data))
         (toc (alist-get 'toc data))
         (meta (list (cons 'title title) (cons 'desc desc) (cons 'rel rel)))
         (html (if (string= rel "index")
                   (docs--page-home meta body)
                 (docs--page meta body toc))))
    (docs--write (expand-file-name (concat rel ".html") docs-out-dir) html)
    (message "  导出 %s" rel)
    (list (cons "t" title)
          (cons "u" (format "/%s.html" rel))
          (cons "d" (or desc ""))
          (cons "c" (substring (docs--plain-text body) 0 (min 3000 (length (docs--plain-text body))))))))

;;; ------------------------------------------------------------ 全站资源

(defun docs--copy-tree (src dest)
  "递归拷贝 SRC 到 DEST，不保留时间戳（沙箱会拒绝 utime）。"
  (make-directory dest t)
  (dolist (f (directory-files src t "\\`[^.]"))
    (let ((to (expand-file-name (file-name-nondirectory f) dest)))
      (if (file-directory-p f)
          (docs--copy-tree f to)
        (copy-file f to t)))))

(defun docs--copy-assets ()
  "把 assets/ 与 public/ 下的静态资源拷进 dist。"
  (let ((assets (expand-file-name "assets" docs-src-dir))
        (public (expand-file-name "public" docs-src-dir)))
    (when (file-directory-p assets)
      (docs--copy-tree assets (expand-file-name "assets" docs-out-dir)))
    (when (file-directory-p public)
      (docs--copy-tree public docs-out-dir))
    ;; 评论组件：有构建产物才拷，没有就只是评论区不出现，别让文档站构建失败
    (when (file-exists-p docs-widget-dist)
      (copy-file docs-widget-dist
                 (expand-file-name "assets/litecwd.js" docs-out-dir) t))))

(defun docs--write-search-index (entries)
  "写 search.json。"
  (let ((json-encoding-pretty-print nil))
    (docs--write (expand-file-name "search.json" docs-out-dir)
                 (json-encode (vconcat (reverse entries))))))

(defun docs--write-sitemap (entries)
  "写 sitemap.xml。"
  (docs--write
   (expand-file-name "sitemap.xml" docs-out-dir)
   (concat
    "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n"
    "<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">\n"
    (mapconcat
     (lambda (e)
       (format "  <url><loc>%s%s</loc></url>\n"
               docs-site-url (cdr (assoc "u" e))))
     (reverse entries) "")
    "</urlset>\n")))

(defun docs--write-404 ()
  "写一个简单的 404 页。"
  (docs--write
   (expand-file-name "404.html" docs-out-dir)
   (concat
    "<!DOCTYPE html>\n<html lang=\"zh-CN\">\n<head>\n"
    (docs--head "页面不存在 · LiteCWD 文档" "页面不存在" nil)
    "</head>\n<body class=\"page-home\">\n"
    "<main class=\"home-main notfound\">"
    "<h1>404</h1><p>这一页不存在，可能是链接过期或地址写错了。</p>"
    "<p><a class=\"btn btn-brand\" href=\"/\">回到首页</a> "
    "<a class=\"btn\" href=\"/guide/getting-started.html\">从快速开始读</a></p>"
    "</main>\n"
    (docs--search-modal)
    (docs--scripts)
    "</body>\n</html>\n")))

(defun docs--write-headers ()
  "写 _headers（Cloudflare Pages 的缓存/安全头）。
注意：当前部署走 GitHub Actions → gh-pages，GitHub Pages 不读这个文件，
它不生效；留着是给以后迁到 Cloudflare Pages 备用。真要改 GitHub Pages 的
缓存，只能在 Cloudflare 侧加规则，或者给文件名带指纹。
规则按顺序合并、后面的覆盖前面的同名头，所以通用规则必须放最前面。"
  (docs--write
   (expand-file-name "_headers" docs-out-dir)
   (concat
    "/*\n"
    "  X-Content-Type-Options: nosniff\n"
    "  Referrer-Policy: strict-origin-when-cross-origin\n"
    "  X-Frame-Options: SAMEORIGIN\n"
    "  Cache-Control: public, max-age=60, stale-while-revalidate=600\n"
    "\n"
    "/assets/*\n"
    "  Cache-Control: public, max-age=3600, stale-while-revalidate=86400\n"
    "\n"
    "/*.webp\n"
    "  Cache-Control: public, max-age=604800\n"
    "\n"
    "/*.png\n"
    "  Cache-Control: public, max-age=604800\n"
    "\n"
    "/*.json\n"
    "  Cache-Control: public, max-age=3600\n"
    "\n"
    "/*.xml\n"
    "  Cache-Control: public, max-age=3600\n")))

;;; ------------------------------------------------------------ 入口

(defun docs-build ()
  "构建整个文档站。"
  (interactive)
  (let ((default-directory docs-repo-root)
        (entries nil)
        (count 0))
    (when (file-directory-p docs-out-dir)
      (delete-directory docs-out-dir t))
    (make-directory docs-out-dir t)
    (message "构建 LiteCWD 文档站 → %s" docs-out-dir)
    (dolist (f (docs--org-files))
      (push (docs--publish-one f) entries)
      (setq count (1+ count)))
    (docs--copy-assets)
    (docs--write-search-index entries)
    (docs--write-sitemap entries)
    (docs--write-404)
    (docs--write-headers)
    (message "完成：%d 页" count)))

(provide 'build-docs)
;;; build-docs.el ends here
