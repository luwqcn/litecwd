# 更新记录

## 0.1.1

本次是一次比较大的精简与重构，核心目标是**减体积、去冗余、统一叫法**。

### 更名

项目由 **CWD** 更名为 **LiteCWD**。

| 项目 | 旧 | 新 |
| --- | --- | --- |
| 根包名 | `cwd` | `litecwd` |
| 组件包 | `litecwd-widget` | `litecwd-widget` |
| API 目录 | `litecwd-api/` | `litecwd-api/` |
| 后台目录 | `litecwd-admin/` | `litecwd-admin/` |
| 文档包名 | `litecwd-docs` | `litecwd-docs` |
| 全局类名 | `CWDComments` | `LiteCWDComments` |
| UMD 全局变量 | `window.CWDComments` | `window.LiteCWDComments` |
| 构建产物 | `cwd.umd.js` / `cwd.es.js` / `cwd.js` | `litecwd.umd.js` / `litecwd.es.js` / `litecwd.js` |
| D1 绑定 | `CWD_DB` | `LITECWD_DB` |
| KV 绑定 | `CWD_AUTH_KV` | `LITECWD_AUTH_KV` |

::: warning 升级注意
- CSS 类名（`.litecwd-*`）和 CSS 变量（`--litecwd-*`）**没有改名**，已有的自定义样式表可以继续使用。
- 更换绑定名后，需要在 `wrangler.jsonc` 里同步修改 `binding`。`database_name` 和 `id` 保持不变，数据不会丢。
- 组件包的引用地址要改成 `litecwd-widget`，UMD 全局变量要改成 `LiteCWDComments`。
:::

### 移除的功能

- **Cloudflare Turnstile 人机验证**：整块删除。服务端不再校验 token，前端不再渲染验证码，`/api/config/comments` 不再下发 `turnstileSiteKey`，`TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY` / `TURNSTILE_ALLOWED_HOSTNAMES` 三个环境变量作废。留言防刷改由「IP 频率限制 + IP/邮箱黑名单 + 审核开关」承担。
- **文章点赞**：整块删除。`/api/like`、`/admin/likes/*` 路由、后台「点赞排行」卡片、`enableArticleLike` 开关全部移除。
- **留言点赞没有移除**，`enableCommentLike` 开关仍然有效。

### 措辞调整

前台面向访客的文案统一由「评论」改为「**留言**」：

- 标题「写下留言」、按钮「提交留言」、统计「共 N 条留言」
- 输入框默认占位符为「**雁过留痕...**」
- 昵称、邮箱字段标签补上必填星号 `*`
- 留言系统后端返回的提示语（如「留言频繁」「留言内容不能为空」）、通知邮件标题与 Telegram 消息一并改为「留言」
- 管理后台（`zh-CN` 语言包）与文档全站的「评论」措辞同步改为「留言」

::: tip 未改动的部分
接口路径（`/api/comments`）、数据库表名、字段名（`enableCommentLike`、`commentPlaceholder` 等）、
CSS 类名与变量前缀**全部保持原样**，仅调整面向人的中文文案。
:::

### 样式

- **组件自带完整视觉样式**，不再需要额外加载 `cwd.css`。`customCssUrl` 退化为可选的覆盖入口，默认不加载。
- 主色调整为柔和赤陶色系（`--litecwd-primary: #d1977e`），深浅色模式各自校准。
- 提交按钮：字号 1.5rem、**字重加粗（600）**、`padding: 1rem 1.25rem`、圆角 0.4rem。
- 禁用态改为实心主色底、仅文字降低一档透明度，不再退成灰底灰字。

### 性能

组件包体积大幅下降：

| 产物 | 优化前 | 优化后 |
| --- | --- | --- |
| `litecwd.umd.js` | 403.42 KB（gzip 96.06） | **179.47 KB（gzip 51.52）** |
| `litecwd.es.js` | 601.86 KB（gzip 119.53） | **168.13 KB（gzip 36.93）** |

主要手段：

- 移除 `node-emoji` 依赖（连带 256 KB 的 `emojilib`），改用内置表情映射表。
- `marked` 与 `dompurify` 改为按需动态加载，首屏不引入。
- 表情包、访问统计等非关键逻辑延后到浏览器空闲时执行。
- ES 格式下 `marked` / `dompurify` 独立成 chunk，可被浏览器缓存复用。

### 修复

- **CORS 请求头白名单**：`allowHeaders` 由 `X-CWD-Like-User` 改为 `X-Site-Id`。此前浏览器端带 `X-Site-Id` 的请求预检会失败，导致前端无法连接 API。
- **留言表单提交按钮恒为禁用**：修复 `updateProps` 中引用未定义变量导致的运行时异常，该异常会打断输入事件的后续处理。
