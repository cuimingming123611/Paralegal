# Feature Capsule: miniprogram-lawyer-entry

> **特性描述**：PR-1 — 原生微信小程序律师入口：微信身份、自助主页发布、异步认证、渠道分享与服务端入口解析。

- **Feature Name**: `miniprogram-lawyer-entry`
- **Branch**: `feature/miniprogram-lawyer-entry`
- **LoopX Goal**: `miniprogram-lawyer-entry-goal`
- **Current Status**: `SPEC_READY_FOR_HUMAN_REVIEW`
- **Contract Status**: `DRAFT (Pending Gate1 Approval)`
- **Implementation Status**: `NOT_STARTED`

## 1. 本次 PR 交付什么

本 PR 先交付律师入口闭环，不包含客户案情采集和 AI：

1. 一个原生微信小程序，客户页在主包，律师工作台在分包。
2. `wx.login` 微信身份与服务端会话。
3. 律师资料填写、保存和自助发布。
4. 认证审核异步进行，不阻塞发布和后续接单。
5. 未认证主页显示“资料待核验”，不显示“已认证律师”。
6. 律师创建渠道、分享卡片和渠道小程序码。
7. 客户通过入口短码进入，服务端解析唯一律师和渠道。
8. 访问事件和关键操作结构化审计。
9. Web 后台仅提供律师认证审核所需的最小页面。

## 2. 关键业务决策

| 决策 | 结果 |
|---|---|
| 认证是否阻塞发布 | 不阻塞；注册并补全资料即可发布 |
| 未认证是否能接单 | 可以通过本人分享入口接单，但显示“资料待核验” |
| 管理员审核作用 | 只增加或取消认证标识，不改变主页发布状态 |
| 律师和渠道归属 | 由服务端入口短码解析，客户端不能传 ID 决定归属 |
| 小程序数量 | MVP 使用一个 AppID、一个原生小程序、两个角色分包 |
| 后端 | MVP 使用微信云开发 CloudBase |
| 审计 | 系统自动记录，人工只在调查或争议时查看 |

## 3. 需要重点评审的问题

1. “注册后可发布、认证异步”的规则是否符合业务预期。
2. “未认证可接单但显示待核验”的风险是否可接受。
3. 分享短码方案是否满足渠道统计和防篡改要求。
4. Web 后台是否只保留认证审核，不提前做复杂运营能力。
5. 审计范围和字段是否足够，且没有录入不必要的敏感内容。
6. Story-2、Story-4 的写入范围是否清晰，是否需要再拆分。
7. 微信真机分享和二维码验收是否满足上线前要求。

## 4. 过程文档索引

1. [01-decisions.md](01-decisions.md) — 小程序、CloudBase、认证解耦、入口短码和审计决策
2. [02-prd.md](02-prd.md) — 本切片需求、用户旅程、范围和承重假设
3. [03-stories.md](03-stories.md) — 5 个可独立验证的 Story
4. [04-contract.md](04-contract.md) — TypeScript 契约、12 条不变量、AC 矩阵和 Verification Plan
5. [05-evidence.md](05-evidence.md) — 待执行验证清单
6. [PR_DESCRIPTION.md](PR_DESCRIPTION.md) — 待创建 GitHub PR 时使用的四段式说明

## 5. Gate1 前状态

- [x] 产品需求基线已建立
- [x] 认证与发布解耦决策已形成 ADR
- [x] Story 与 AC 已映射
- [x] TypeScript 契约已形成
- [x] 分享入口、审计和权限边界已说明
- [ ] 人类评审本 Feature 胶囊
- [ ] 推送分支并创建 Draft PR
- [ ] 第二 GitHub 账号完成 Gate1 契约评论
- [ ] 执行 `loopx-flow approve contract miniprogram-lawyer-entry`