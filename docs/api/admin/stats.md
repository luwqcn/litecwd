# 统计数据

统计数据接口用于获取留言统计、站点列表等数据看板相关信息。

所有接口都需要在请求头中携带 Bearer Token。

```http
Authorization: Bearer <token>
```

## 1.1 获取留言统计数据（数据看板）

```
GET /admin/stats/comments
```

用于管理后台「数据看板」展示留言整体统计、按站点统计以及最近 30 天留言趋势。

- 方法：`GET`
- 路径：`/admin/stats/comments`
- 鉴权：需要（Bearer Token）

**查询参数**

| 名称     | 位置  | 类型   | 必填 | 说明                            |
| -------- | ----- | ------ | ---- | ------------------------------- |
| `siteId` | query | string | 否   | 按站点 ID 筛选留言数据，如 `blog`、`docs` |

说明：

- 当提供 `siteId` 参数且不为 `default` 时，仅返回该站点下的留言统计数据

**成功响应**

- 状态码：`200`

```json
{
	"summary": {
		"total": 123,
		"approved": 100,
		"pending": 20,
		"rejected": 3
	},
	"domains": [
		{
			"domain": "example.com",
			"total": 80,
			"approved": 70,
			"pending": 8,
			"rejected": 2
		},
		{
			"domain": "blog.example.com",
			"total": 30,
			"approved": 20,
			"pending": 9,
			"rejected": 1
		}
	],
	"last7Days": [
		{
			"date": "2026-01-15",
			"total": 10
		},
		{
			"date": "2026-01-16",
			"total": 12
		}
	]
}
```

字段说明：

| 字段名               | 类型                | 说明                                  |
| -------------------- | ------------------- | ------------------------------------- |
| `summary`            | object              | 留言整体汇总统计                      |
| `summary.total`      | number              | 留言总数                              |
| `summary.approved`   | number              | 已通过留言数                          |
| `summary.pending`    | number              | 待审核留言数                          |
| `summary.rejected`   | number              | 已拒绝留言数                          |
| `domains`            | Array\<DomainStat\> | 按站点聚合的留言统计列表              |
| `domains[].domain`   | string              | 站点 ID（如 `blog`、`docs` 或 `default`） |
| `domains[].total`    | number              | 该站点下留言总数                      |
| `domains[].approved` | number              | 该站点下已通过留言数                  |
| `domains[].pending`  | number              | 该站点下待审核留言数                  |
| `domains[].rejected` | number              | 该站点下已拒绝留言数                  |
| `last7Days`          | Array\<DailyStat\>  | 最近 30 天的每日留言数（按自然日聚合） |
| `last7Days[].date`   | string (YYYY-MM-DD) | 日期，UTC 时间格式化后的自然日        |
| `last7Days[].total`  | number              | 当日留言总数                          |

**错误响应**

- 状态码：`500`

```json
{
	"message": "获取统计数据失败"
}
```
