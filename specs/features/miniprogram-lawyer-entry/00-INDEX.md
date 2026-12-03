# Feature Capsule: miniprogram-lawyer-entry

> **特性描述**：PR-1 — 原生微信小程序律师入口：微信身份、自助主页发布、异步认证、渠道分享与服务端入口解析。

- **Feature Name**: `miniprogram-lawyer-entry`
- **Branch**: `feature/miniprogram-lawyer-entry`
- **LoopX Goal**: `miniprogram-lawyer-entry-goal`
- **Current Status**: `SPEC_READY_FOR_HUMAN_REVIEW`
- **Contract Status**: `DRAFT (Pending Gate1 Approval)`
- **Implementation Status**: `NOT_STARTED`

## 1. 本次 PR 交付什么

1. 一个原生微信小程序，客户页在主包，律师工作台在分包。
2. `wx.login` 与微信云开发身份。
3. 律师资料填写、保存和自助发布。
4. 认证审核异步进行，不阻塞发布和后续接单。
5. 未认证主页显示透明的未认证/待核验状态。
6. 律师创建渠道、分享卡片和渠道小程序码。
7. 客户通过入口短码进入，云函数解析唯一律师和渠道。
8. 访问事件和关键操作结构化审计。
9. Web 后台仅提供律师认证审核所需的最小页面。
10. 固化小程序设计规范和 Web 后台 AI 配置方案；AI 配置界面在 PR-3 实现，不在 PR-1 编码范围。

## 2. 正式技术基线

```text
微信原生小程序
├── 主包：公开律师页
└── 分包：律师工作台
        ↓
微信云开发 CloudBase
├── PostgreSQL 模式
├── 云函数
├── RLS 行级权限
├── 云存储
└── 静态网站托管
```

- 不使用 CloudBase 文档型数据库作为主库。
- 云开发环境创建时选择 PostgreSQL，创建后不可切换。
- 关键写操作通过 `wx.cloud.callFunction` 调用云函数。
- 云函数通过 `pg` 连接池访问 PostgreSQL，数据库连接信息只放在云函数环境变量。
- 管理员权限和 service role 不进入小程序。

## 3. 关键业务决策

| 决策 | 结果 |
|---|---|
| 认证是否阻塞发布 | 不阻塞；注册并补全资料即可发布 |
| 未认证是否能接单 | 可以通过本人分享入口接单，但显示待核验/未认证状态 |
| 管理员审核作用 | 只增加或取消认证标识，不改变主页发布状态 |
| 律师和渠道归属 | 由服务端入口短码解析，客户端不能传 ID 决定归属 |
| 小程序数量 | MVP 使用一个 AppID、一个原生小程序、两个角色分包 |
| 后端 | 微信云开发 CloudBase PostgreSQL 模式 |
| 数据访问 | 关键写操作走云函数；RLS 默认拒绝 |
| 审计 | 系统自动记录，人工只在调查或争议时查看 |
| AI 配置 | Web 后台可配置；AI 参数和 API Key 保存到 `ai_settings`，运行时由云函数读取；读取接口只返回掩码 |

## 4. 费用与资质

### 开发阶段

- CloudBase 免费体验环境：¥0；
- 每月 3,000 资源点；
- 仅用于开发和内部测试。

### 正式小范围试点

- 建议 CloudBase 标准版：约 ¥199/月；
- 包含 330,000 资源点、7 天数据回档、手机号登录能力和 99.95% SLA；
- AI 模型调用和短信另计。

### 上线资质

- 腾讯云账号实名认证；
- 微信小程序主体认证和备案；
- 小程序类目为工具类，优先评估“工具-办公”；
- 不按法律服务平台报审，不要求经营范围含法律咨询的营业执照；
- 不要求律所执业许可证作为小程序类目资质；
- 不要求律师执业资格证作为小程序类目资质；律师材料仅用于产品内部核验；
- 用户隐私保护指引、授权和删除机制。

详细依据见 [CloudBase 运行与费用基线](../../../docs/design/cloudbase-operating-baseline.md) 和 [工具类产品边界](../../../docs/adr/0003-tools-category-and-product-boundary.md)。

## 5. 需要重点评审的问题

1. 使用 CloudBase PostgreSQL 模式是否接受供应商绑定。
2. 免费环境只用于开发、正式试点升级标准版的预算是否接受。
3. 工具类产品定位和页面文案边界是否清晰。
4. “未认证可接单但显示待核验”的风险是否可接受。
5. 分享短码和云函数解析是否满足渠道统计与防篡改要求。
6. RLS 与云函数权限边界是否足够清晰。
7. 认证审核和关键写操作是否需要增加额外审计字段。
8. 小程序设计风格是否符合律师端和客户侧场景。
9. AI 配置、提示词版本和发布包方案是否满足后续运营。
10. 后台将 AI 参数和 API Key 保存到数据库、读取时仅返回掩码的方案是否接受。

## 6. 过程文档索引

1. [01-decisions.md](01-decisions.md) — CloudBase PostgreSQL、认证解耦、入口短码和审计决策
2. [02-prd.md](02-prd.md) — 本切片需求、用户旅程、范围和承重假设
3. [03-stories.md](03-stories.md) — 5 个可独立验证的 Story
4. [04-contract.md](04-contract.md) — TypeScript 契约、19 条不变量、AC 矩阵和 Verification Plan
5. [05-evidence.md](05-evidence.md) — 待执行验证清单
6. [miniprogram-design-system.md](../../../docs/design/miniprogram-design-system.md) — 小程序视觉、组件和场景设计规范
7. [admin-ai-configuration.md](../../../docs/design/admin-ai-configuration.md) — Web 后台 AI 配置、提示词和发布方案
8. [0004-versioned-ai-configuration.md](../../../docs/adr/0004-versioned-ai-configuration.md) — AI 发布包 ADR
9. [PR_DESCRIPTION.md](PR_DESCRIPTION.md) — 待创建 GitHub PR 时使用的四段式说明

## 7. Gate1 前状态

- [x] 产品需求基线已建立
- [x] 认证与发布解耦决策已形成 ADR
- [x] CloudBase PostgreSQL 决策已形成 ADR
- [x] 工具类产品边界已形成 ADR
- [x] 小程序设计规范已建立
- [x] Web 后台 AI 配置与发布包方案已建立
- [x] 费用与资质基线已建立
- [x] Story 与 AC 已映射
- [x] TypeScript 契约已形成
- [ ] 人类评审本 Feature 胶囊、设计规范和 AI 配置方案
- [ ] 推送分支并创建 Draft PR
- [ ] 第二 GitHub 账号完成 Gate1 契约评论
- [ ] 执行 `loopx-flow approve contract miniprogram-lawyer-entry`