# Architecture Decisions: miniprogram-lawyer-entry

- **Status**: APPROVED BY HUMAN (cuimingming123611@2026-12-03 13:16:40)
- **Feature**: `miniprogram-lawyer-entry`
- **Linked ADRs**:
  - [ADR-0001 认证不阻塞自助发布与咨询承接](../../../docs/adr/0001-self-service-publishing-before-certification.md)
  - [ADR-0002 MVP 使用 CloudBase PostgreSQL 模式](../../../docs/adr/0002-cloudbase-postgresql-mvp.md)
  - [ADR-0003 小程序按工具类报审](../../../docs/adr/0003-tools-category-and-product-boundary.md)
  - [ADR-0004 AI 配置采用不可变发布包](../../../docs/adr/0004-versioned-ai-configuration.md)
  - [ADR-0005 MVP 以直接分享卡片作为主流程](../../../docs/adr/0005-direct-share-card-primary.md)
  - [ADR-0006 支持用户主动分享到朋友圈](../../../docs/adr/0006-user-initiated-timeline-sharing.md)
- **Product Baseline**: [paralegal-mvp.md](../../../docs/prd/paralegal-mvp.md)
- **Operating Baseline**: [cloudbase-operating-baseline.md](../../../docs/design/cloudbase-operating-baseline.md)

## 1. 产品与交付边界

本 PR 只交付律师入口闭环：微信身份、律师资料、自助主页发布、异步认证、渠道创建、分享入口解析、基础访问事件和审计。客户案情采集、AI、线索工作台、模板后台放在后续 PR。

## 2. 技术路线

### 决策 1：一个微信小程序，两个角色区域

采用一个 AppID，一个原生微信小程序。客户公开页放在主包，律师工作台放在分包。

选择原因：

- 只需要维护一套登录、分享和发布体系；
- 分享页进入路径最短；
- 后续如拆成两个 AppID，服务端接口和数据模型可以复用。

放弃方案：同时创建两个小程序。当前会造成双份发布、登录、分享和审核成本。

### 决策 2：微信原生技术栈

采用 WXML、WXSS、TypeScript、微信原生组件、`wx.cloud` 和微信原生 API。通过 `miniprogram-ci` 发布。不使用 uni-app、Taro、H5 或 WebView 承载核心流程。

### 决策 3：CloudBase PostgreSQL 模式

采纳 [ADR-0002](../../../docs/adr/0002-cloudbase-postgresql-mvp.md)。

创建云开发环境时选择 PostgreSQL 模式。该类型创建后不可更改，因此开发和正式环境都必须从 PostgreSQL 模式开始。

采用：

- 云函数；
- PostgreSQL；
- RLS；
- 云存储；
- 静态网站托管；
- CloudBase 身份认证。

不采用：

- 文档型数据库作为主数据库；
- service role 密钥进入小程序；
- 小程序直接修改关键业务表；
- 控制台手工改表代替 SQL migration。

### 决策 4：数据访问边界

```text
小程序公开读取
→ CloudBase 客户端 SDK + RLS

小程序关键写操作
→ wx.cloud.callFunction
→ Cloud Function
→ pg Pool
→ PostgreSQL 事务 + RLS/服务端校验

Web 管理后台
→ 受控管理员身份
→ Cloud Function / CloudBase 数据访问
→ PostgreSQL
```

关键规则：

1. 云函数从微信云开发上下文获取 OpenID。
2. 客户端不得传入或覆盖 `lawyerId`、认证状态、渠道归属和审计身份。
3. service role 和 PostgreSQL 密码只能存在于云函数环境变量。
4. 所有 SQL 使用参数占位符。
5. 关键写操作和审计记录在同一 PostgreSQL 事务中完成。

### 决策 5：认证与发布解耦

采纳 [ADR-0001](../../../docs/adr/0001-self-service-publishing-before-certification.md)。认证审核异步进行，主页发布和咨询承接不等待认证。

### 决策 6：分享入口使用服务端短码

律师和渠道不直接暴露为客户端可修改的业务主键。每次分享使用随机 `entryCode`，云函数解析为唯一律师和渠道，并签发短时 `entrySessionId`。

放弃方案：分享链接直接携带 `lawyerId` 和 `channelId`。该方案可被客户篡改并伪造线索归属。

### 决策 7：审计由系统自动写入

关键业务写操作在云函数事务中自动生成结构化审计记录。审计不使用普通应用日志代替，也不要求管理员日常逐条查看。

### 决策 8：免费环境与正式套餐

- 开发和内部测试使用 CloudBase 免费体验环境；
- 正式试点前升级为 CloudBase 标准版；
- 免费环境在小程序发布后通常只保留到上线后第 15 天；
- 个人版仅用于极低流量验证，不作为正式法律业务环境。

费用和资质细节见 [CloudBase 运行与费用基线](../../../docs/design/cloudbase-operating-baseline.md)。

### 决策 9：小程序按工具类报审

采纳 [ADR-0003](../../../docs/adr/0003-tools-category-and-product-boundary.md)。

小程序按工具类报审，优先评估“工具-办公”，不走法律服务类目。

产品定位为律师个人主页、案情信息整理和咨询线索承接工具：

- 不以平台名义提供法律意见；
- 不做公开律师市场、搜索、排名或撮合；
- 不承诺委托或诉讼结果；
- 页面文案避免“法律服务平台”“在线法律咨询平台”等表述；
- 律师认证材料只作为产品内部风控数据，不作为法律服务类目资质。
### 决策 10：使用统一小程序设计规范

采纳 [miniprogram-design-system.md](../../../docs/design/miniprogram-design-system.md)。

- 设计关键词为可信、克制、专业、低压力、清晰；
- 客户侧一屏一事，律师侧强调效率；
- 使用墨蓝、暖白和少量铜色；
- 客户页放主包，律师页放分包；
- 使用微信原生组件、原生导航、`rpx` 和安全区；
- 状态和异常必须同时有文字和视觉提示；
- 不建设公开律师市场、排名或推荐视觉。

### 决策 11：AI 配置使用版本化发布包

采纳 [ADR-0004](../../../docs/adr/0004-versioned-ai-configuration.md) 和 [admin-ai-configuration.md](../../../docs/design/admin-ai-configuration.md)。

- PR-1 只固化设计、数据边界和管理员权限，不实现 AI 配置界面；
- PR-2 使用固定发布包完成 AI 运行时；
- PR-3 实现 AI 全局设置、案型配置、提示词编辑、预览、发布和恢复；
- 提示词分为固定安全规则、可编辑业务提示词和固定输出 Schema；
- AI 发布包绑定模板、提示词、模型参数和输出 Schema；
- 草稿创建后绑定 `ai_release_id`，不因后台发布新版本而变化；
- AI 配置（含 API Key）直接保存到 PostgreSQL 的 `ai_settings` 表；Web 后台可配置和修改，云函数调用时直接读取；读取接口只返回掩码，完整 Key 不进入小程序和日志。
### 决策 12：MVP 以直接分享卡片作为主流程

采纳 [ADR-0005](../../../docs/adr/0005-direct-share-card-primary.md)。律师通过微信原生分享卡片发送给好友或微信群，分享路径携带渠道短码。小程序码不作为 MVP 上线前置条件，主体认证通过后再作为线下补充入口。

### 决策 13：支持用户主动分享到朋友圈

采纳 [ADR-0006](../../../docs/adr/0006-user-initiated-timeline-sharing.md)。渠道页引导律师进入公开主页，由用户通过微信右上角菜单主动分享到朋友圈。小程序不尝试自动发布朋友圈，分享查询参数继续携带 ntryCode。

## 3. 数据边界

- 公开页只返回公开资料、认证标识和接单状态。
- 手机号、认证材料、OpenID 和内部审核备注不出现在公开接口。
- 事件记录不包含案情正文和完整手机号。
- 审计记录保存业务对象 ID、状态变化和原因，不保存敏感正文。
- 认证材料存入 CloudBase 云存储，通过短时授权地址访问。

## 4. 本次取舍

- 采用 CloudBase PostgreSQL 换取更低的 MVP 运维成本，接受微信云开发供应商绑定。
- 使用标准 PostgreSQL 连接和 SQL migration，保持数据模型可迁移。
- 采用单小程序换取发布效率，接受律师端与客户端的包体和角色隔离设计要求。
- 采用待核验标识换取自助闭环，接受一定程度转化率损失。