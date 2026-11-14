# 站点隔离

LiteCWD 留言系统支持通过 `siteId` 参数实现多站点数据隔离。当你需要为多个不同的网站或博客使用同一套留言系统后端时，可以通过 `siteId` 来区分不同站点的留言数据。

## 功能说明

- **数据隔离**：每个 `siteId` 对应独立的留言数据，不同站点的留言互不干扰
- **统一管理**：所有站点共用同一个后端 API 和管理后台，通过 siteId 进行区分

## 前端配置

在初始化留言组件时，通过 `siteId` 参数指定站点标识：

```html
<div id="comments"></div>
<script src="https://unpkg.com/litecwd-widget@0.1.x/dist/litecwd.js"></script>

<script>
	const comments = new LiteCWDComments({
		el: '#comments',
		apiBaseUrl: 'https://your-api.example.com',
		siteId: 'blog', // 站点 ID，例如：blog, docs, forum
	});
	comments.mount();
</script>
```

### 参数说明

| 参数      | 类型   | 必填 | 说明                       |
| --------- | ------ | ---- | -------------------------- |
| `siteId`  | string | 否   | 站点标识符，用于隔离不同站点的留言数据 |

### siteId 命名建议

- 使用小写字母、数字和连字符，如 `blog`、`docs`、`my-site-1`
- 避免使用特殊字符和空格
- 建议使用有意义的名称，便于识别不同站点

## 多站点示例

如果你有多个站点，可以为每个站点配置不同的 `siteId`：

```html
<!-- 博客站点 -->
<div id="blog-comments"></div>
<script>
	const blogComments = new LiteCWDComments({
		el: '#blog-comments',
		apiBaseUrl: 'https://your-api.example.com',
		siteId: 'blog',
	});
	blogComments.mount();
</script>

<!-- 文档站点 -->
<div id="docs-comments"></div>
<script>
	const docsComments = new LiteCWDComments({
		el: '#docs-comments',
		apiBaseUrl: 'https://your-api.example.com',
		siteId: 'docs',
	});
	docsComments.mount();
</script>
```

## 注意事项

[为什么设置完 siteId 后，留言区不显示旧的留言数据？](/common-problems.html#_1-为什么设置完-siteid-后-留言区不显示旧的留言数据)
