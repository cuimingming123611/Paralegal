# Paralegal 律师助手小程序

律师个人 IP 智能转化工具的 MVP。

## 产品形态

- 一个原生微信小程序：客户公开页在主包，律师工作台在分包。
- 一个极简 Web 业务后台：MVP 先用于律师认证审核。
- 后端采用微信云开发 CloudBase PostgreSQL 模式。
- 关键写操作通过云函数完成，数据库启用 RLS。
- 认证材料使用 CloudBase 云存储，管理后台使用静态网站托管。

核心闭环：

```text
律师注册 → 完善资料 → 自助发布主页 → 创建渠道 → 微信分享/二维码
→ 客户进入指定律师页面 → 律师认证异步审核继续执行
```

## 当前 Development Slice

PR-1：`miniprogram-lawyer-entry`

- 微信登录和律师身份；
- 律师资料与认证材料；
- 自助主页发布；
- 异步认证审核；
- 渠道分享入口和二维码；
- 云函数入口短码解析；
- 访问事件和结构化审计；
- CloudBase PostgreSQL、RLS 和 SQL migration 基线。

客户案情采集、AI 追问与摘要、线索工作台、模板业务后台在后续 PR 交付。

## 费用与资质

- 开发测试：CloudBase 免费体验环境，¥0；
- 正式小范围试点：建议标准版约 ¥199/月；
- AI 模型和短信另计；
- 小程序按工具类报审，优先评估“工具-办公”，不走法律服务类目；上线前仍需主体认证、备案和隐私合规。

## 文档

- [MVP 需求基线](docs/prd/paralegal-mvp.md)
- [认证与发布解耦决策](docs/adr/0001-self-service-publishing-before-certification.md)
- [CloudBase PostgreSQL 决策](docs/adr/0002-cloudbase-postgresql-mvp.md)
- [工具类产品边界](docs/adr/0003-tools-category-and-product-boundary.md)
- [CloudBase 运行与费用基线](docs/design/cloudbase-operating-baseline.md)
- [小程序设计规范](docs/design/miniprogram-design-system.md)
- [Web 后台 AI 配置方案](docs/design/admin-ai-configuration.md)
- [AI 发布包决策](docs/adr/0004-versioned-ai-configuration.md)
- [PR-1 Feature Capsule](specs/features/miniprogram-lawyer-entry/00-INDEX.md)
- [PR-1 契约](specs/features/miniprogram-lawyer-entry/04-contract.md)
- [PR-1 说明草稿](specs/features/miniprogram-lawyer-entry/PR_DESCRIPTION.md)

## 本地门禁

```text
npm run typecheck
npm run lint
npm run build
npm run test
```