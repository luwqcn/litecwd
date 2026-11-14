# 管理员 API

管理员接口用于登录后台、查看和管理留言、配置邮件通知和留言显示设置。

除登录接口外，所有管理员接口都需要在请求头中携带 Bearer Token。

```http
Authorization: Bearer <token>
```

Token 通过登录接口获取，有效期为 48 小时。

## 接口分类

### [身份认证相关](./admin/auth.md)

- **管理员登录** `POST /admin/login` - 获取后续调用其他管理员接口所需的临时 Token

### [留言管理相关](./admin/comments.md)

- **获取留言列表** `GET /admin/comments/list` - 获取留言列表，用于后台管理页面展示
- **更新留言状态** `PUT /admin/comments/status` - 更新留言状态（例如通过 / 拒绝）
- **更新留言内容** `PUT /admin/comments/update` - 更新留言的详细信息
- **删除指定留言** `DELETE /admin/comments/delete` - 删除指定留言
- **加入 IP 黑名单** `POST /admin/comments/block-ip` - 将指定 IP 加入留言黑名单
- **加入邮箱黑名单** `POST /admin/comments/block-email` - 将指定邮箱加入留言黑名单

### [数据管理相关](./admin/data-migration.md)

- **导出所有留言数据** `GET /admin/comments/export` - 导出所有留言数据（仅留言）
- **导入留言数据** `POST /admin/comments/import` - 导入留言数据，支持 Twikoo / Artalk / LiteCWD JSON
- **导出配置数据** `GET /admin/export/config` - 导出系统配置（Settings 表）
- **导入配置数据** `POST /admin/import/config` - 导入系统配置
- **导出访问 / 点赞统计数据** `GET /admin/export/stats` - 导出访问量、按日统计和点赞明细
- **导入访问 / 点赞统计数据** `POST /admin/import/stats` - 导入访问和点赞统计
- **全量导出（备份）** `GET /admin/export/backup` - 一次性导出留言 + 配置 + 统计数据
- **全量导入（恢复）** `POST /admin/import/backup` - 从备份文件恢复全部数据

### [留言设置相关](./admin/settings.md)

- **获取留言配置** `GET /admin/settings/comments` - 获取留言配置
- **更新留言配置** `PUT /admin/settings/comments` - 更新留言配置

### [邮件通知配置相关](./admin/email-notify.md)

- **获取邮件通知配置** `GET /admin/settings/email-notify` - 获取邮件通知配置
- **更新邮件通知配置** `PUT /admin/settings/email-notify` - 更新邮件通知配置
- **测试邮件发送** `POST /admin/settings/email-test` - 测试邮件通知配置是否正确

### [统计数据相关](./admin/stats.md)

- **获取留言统计数据** `GET /admin/stats/comments` - 用于管理后台「数据看板」展示留言整体统计

### [访问统计相关](./admin/analytics.md)

- **获取访问统计概览** `GET /admin/analytics/overview` - 用于管理后台「访问统计」页面展示整体访问数据
- **获取页面访问统计** `GET /admin/analytics/pages` - 用于管理后台「访问统计」页面展示各个页面的访问明细

### [功能设置相关](./admin/feature-settings.md)

- **获取功能设置** `GET /admin/settings/feature` - 获取功能开关设置（留言点赞等）
- **更新功能设置** `PUT /admin/settings/feature` - 更新功能开关设置

### [S3 备份相关](./admin/s3-backup.md)

- **获取 S3 配置** `GET /admin/settings/s3` - 获取 S3 存储配置信息
- **更新 S3 配置** `PUT /admin/settings/s3` - 更新 S3 存储配置信息
- **触发备份** `POST /admin/backup/s3` - 手动触发数据备份到 S3
- **获取备份列表** `GET /admin/backup/s3/list` - 获取 S3 存储中的备份文件列表
- **下载备份** `GET /admin/backup/s3/download` - 从 S3 下载指定的备份文件
- **删除备份** `DELETE /admin/backup/s3` - 删除 S3 存储中指定的备份文件
