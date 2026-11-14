---
layout: home

hero:
  name: LiteCWD 留言系统
  tagline: 基于 Cloudflare Workers 与全球边缘网络的免服务器、极速安全、即插即用留言系统。
  image:
    src: https://cwd.js.org/icon.png
    alt: 文档封面
  actions:
    - theme: brand
      text: 开始使用
      link: /guide/getting-started
    - theme: alt
      text: Github
      link: https://github.com/anghunk/cwd
    - theme: alt
      text: 常见问题
      link: /common-problems

features:
  - icon: ⚡️
    title: 全球边缘加速
    details: 基于 Cloudflare 全球 300+ 节点网络，毫秒级响应，自动扩缩容，无需管理服务器
  - icon: 💬
    title: 完善留言体系
    details: 支持多站点管理，支持嵌套回复、分页加载、Markdown 渲染、富文本支持与访客信息记忆
  - icon: 🔔
    title: 智能邮件通知
    details: 新留言、回复提醒实时推送，支持自定义邮件模板，兼容各大邮箱服务商
  - icon: 📊
    title: 可视化数据看板
    details: 留言趋势分析、访问统计、用户画像洞察，全方位了解站点互动情况
  - icon: 🛡️
    title: 多维度内容风控
    details: 手动审核机制、IP 屏蔽、邮箱黑名单，有效防范垃圾留言与恶意攻击
  - icon: 🔄
    title: 便捷数据迁移
    details: 一键导入其他留言系统数据，无缝切换，保留历史互动记录
  - icon: 🔒
    title: 企业级安全
    details: 管理员鉴权、CORS 跨域保护、SQL 注入防护，全方位保障数据安全
  - icon: 🔌
    title: 灵活 API 集成
    details: 提供完整 REST API 与 SDK，一行代码嵌入，适配 Vue、React 等任意框架
---

<script setup>
import FooterDoc from './.vitepress/components/footerDoc.vue';
</script>

> [!TIP] 十分抱歉！
> 由于开发团队目前只有一个人，在更新功能后文档可能会滞后。如果遇到问题，请先查看文档是否有更新。  
> 如果文档没有更新或者文档描述与实际有误，请在 GitHub 仓库的 Issues 中及时反馈。  
> 如果是更改比较重大的功能，我会在 [更新记录](/guide/changelog) 中更新。

<FooterDoc />
