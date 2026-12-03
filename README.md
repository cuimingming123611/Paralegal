# Paralegal 律师助手小程序

律师个人 IP 智能转化工具的 MVP。

## 产品形态

- 一个原生微信小程序：客户公开页在主包，律师工作台在分包。
- 一个极简 Web 业务后台：MVP 先用于律师认证审核。
- 后端采用微信云开发 CloudBase：云函数、云数据库、云存储和静态托管。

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
- 服务端入口短码解析；
- 访问事件和结构化审计。

客户案情采集、AI 追问与摘要、线索工作台、模板业务后台在后续 PR 交付。

## 文档

- [MVP 需求基线](docs/prd/paralegal-mvp.md)
- [认证与发布解耦决策](docs/adr/0001-self-service-publishing-before-certification.md)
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