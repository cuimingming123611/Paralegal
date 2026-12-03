# PR-1: 原生微信小程序律师入口与 CloudBase PostgreSQL 自助发布

> **Draft status**: Specification ready for human review. Implementation has not started.
>
> **LoopX Goal**: `miniprogram-lawyer-entry-goal`

## Part 1 — Motivation / 动机与业务结果

### 中文

本 PR 解耦“律师认证”和“可发布、可分享、可承接咨询”，让律师注册并补全必要资料后即可发布主页，同时保留异步认证和风险控制。

```text
律师微信登录
→ 填写主页资料
→ 发布主页（无需等待认证）
→ 提交认证材料（异步）
→ 创建推广渠道
→ 分享主页或渠道二维码
→ 客户打开指定律师页面
→ 云函数解析律师与渠道
→ 页面显示公开资料及认证/待核验状态
```

未认证律师可以进入业务闭环，但页面必须明确显示未认证/待核验状态，不能展示“已认证律师”。管理员可以异步审核、禁用账号、下线主页或暂停接单。

小程序按工具类报审，优先评估“工具-办公”，产品定位为律师个人主页、案情信息整理和咨询线索承接工具，不以平台名义提供法律意见或律师撮合服务。

### English

This PR decouples certification from self-service publishing. A lawyer can publish and share a profile without waiting for manual review, while an unverified profile is explicitly labeled and never represented as verified.

## Part 2 — Approach / 技术与业务方案

### 产品形态

- MVP 使用一个原生微信小程序和一个 AppID。
- 客户公开页放在主包，律师工作台放在分包。
- Web 后台只承担律师认证审核。
- 不使用 H5、WebView、uni-app 或 Taro 承载核心流程。

### CloudBase PostgreSQL

```text
微信原生小程序
├── 公开读取：CloudBase 客户端 SDK + RLS
└── 关键写操作：wx.cloud.callFunction
                     ↓
                 云函数
                     ↓ pg Pool
           CloudBase PostgreSQL
                     ↓
                SQL 事务 + RLS
```

- 云开发环境创建时必须选择 PostgreSQL 模式；
- 数据库类型创建后不可更改；
- 云函数通过官方支持的 PostgreSQL 协议和 `pg` 连接池访问；
- PostgreSQL 连接信息只放在云函数环境变量；
- 关键写操作通过云函数完成，小程序端不直接写业务表；
- 认证材料使用 CloudBase 云存储；
- 管理后台使用 CloudBase 静态网站托管；
- 数据库变更使用可追踪 SQL migration。

### 设计规范

- 设计关键词为可信、克制、专业、低压力、清晰；
- 客户侧一屏一事，律师侧强调效率；
- 使用墨蓝、暖白和少量铜色；
- 客户页放主包，律师页放分包；
- 使用原生导航、`rpx` 和安全区；
- 状态和异常同时显示文字与视觉提示。

### 微信原生能力

- `wx.login`：建立微信身份；
- `wx.cloud` / `wx.cloud.callFunction`：调用云开发资源；
- `wx.chooseMedia` / CloudBase 云存储：上传认证材料；
- `onShareAppMessage` / `onShareTimeline`：分享律师主页和渠道入口；
- `wx.getLaunchOptionsSync`：读取分享和二维码入口；
- `wx.saveImageToPhotosAlbum`：保存渠道二维码；
- `miniprogram-ci`：预览、上传和 CI。

### 分享入口

1. 律师创建渠道后，服务端生成随机 `entryCode`。
2. 分享卡片路径只携带 `entryCode`。
3. 小程序码通过云函数调用微信接口生成，`scene` 也只携带短码。
4. 页面启动后调用云函数 `resolveEntry(entryCode)`。
5. 云函数校验账号、主页、接单和渠道状态，返回律师公开资料、渠道信息和 `entrySessionId`。
6. 客户端不能提交 `lawyerId` 或 `channelId` 来决定归属。

### AI 配置边界

AI 配置后台不在 PR-1 编码范围：

- PR-1 只固化信息架构、发布包和版本边界；
- PR-2 使用固定发布包完成 AI 追问和摘要；
- PR-3 实现 AI 全局设置、案型模板、提示词、预览、发布和恢复；
- 提示词分为固定安全规则、可编辑业务提示词和固定输出 Schema；
- Web 后台可以配置 AI 参数和 API Key，并保存到 PostgreSQL 的 `ai_settings`；
- 云函数调用 AI 时直接读取当前配置；
- 管理后台读取配置时只返回掩码，不返回完整 Key；
- 完整 Key 不进入小程序、公开接口和日志；
- MVP 暂不引入 KMS、Secret Manager 或多层加密。

详细方案见 `docs/design/admin-ai-configuration.md` 和 `docs/adr/0004-versioned-ai-configuration.md`。

### 认证状态

```text
not_submitted → pending → verified
                       ↘ rejected → pending
```

认证状态不参与主页发布判断。只有 `verified` 状态可以返回 `verified=true`。

### 审计

关键写操作由云函数自动写入结构化审计记录：

- 主页发布；
- 管理员认证审核；
- 账号禁用；
- 主页下线；
- 渠道状态变化。

审计记录包含操作者类型、操作者 ID、动作、目标、前后状态、结果和请求 ID，不保存完整手机号、认证材料和案情正文。

## Part 3 — Review Guide / 重点文件与决策

| 评审对象 | 路径 |
|---|---|
| Feature 总览 | `specs/features/miniprogram-lawyer-entry/00-INDEX.md` |
| 产品需求基线 | `docs/prd/paralegal-mvp.md` |
| 认证解耦决策 | `docs/adr/0001-self-service-publishing-before-certification.md` |
| CloudBase PostgreSQL 决策 | `docs/adr/0002-cloudbase-postgresql-mvp.md` |
| 工具类产品边界 | `docs/adr/0003-tools-category-and-product-boundary.md` |
| 小程序设计规范 | `docs/design/miniprogram-design-system.md` |
| Web 后台 AI 配置方案 | `docs/design/admin-ai-configuration.md` |
| AI 发布包决策 | `docs/adr/0004-versioned-ai-configuration.md` |
| 费用与资质基线 | `docs/design/cloudbase-operating-baseline.md` |
| 实现取舍 | `specs/features/miniprogram-lawyer-entry/01-decisions.md` |
| Story 与 AC | `specs/features/miniprogram-lawyer-entry/03-stories.md` |
| TypeScript 契约 | `specs/features/miniprogram-lawyer-entry/04-contract.md` |

### 本 PR 的 5 个 Story

1. `Story-1`：原生小程序基础、微信登录、CloudBase PostgreSQL 环境和 RLS 基线。
2. `Story-2`：律师资料、认证材料、自助发布和待核验状态。
3. `Story-3`：管理员异步认证审核和认证标识。
4. `Story-4`：渠道创建、分享卡片、小程序码和入口解析。
5. `Story-5`：访问事件、结构化审计和 PostgreSQL 事务。

### 人工重点确认

- [ ] 是否接受 CloudBase PostgreSQL 模式和供应商绑定？
- [ ] 免费环境只用于开发，正式试点升级标准版，是否接受？
- [ ] 工具类产品定位和页面文案边界是否清晰？
- [ ] 小程序设计风格是否符合律师端和客户侧场景？
- [ ] AI 配置、提示词版本和发布包设计是否满足后续运营？
- [ ] 未认证律师允许通过本人入口接单，是否接受？
- [ ] “资料待核验”提示是否符合业务和合规要求？
- [ ] Web 后台本期只做认证审核，是否足够？
- [ ] 分享短码方案是否能满足渠道统计？
- [ ] 审计范围和字段是否合适？

## Part 4 — Risks & Verification / 风险与验证

### 费用基线

| 阶段 | 方案 | 费用 |
|---|---|---:|
| 开发测试 | 免费体验版，3,000 资源点/月 | ¥0 |
| 正式试点 | 标准版，330,000 资源点/月 | 约 ¥199/月 |
| AI 模型 | 独立计费 | 按量 |
| 短信 | 独立计费 | 按量 |

免费环境在小程序发布后通常只保留到上线后第 15 天，不能作为长期生产环境。

### 资质基线

- 腾讯云账号实名认证；
- 微信小程序主体认证和备案；
- 小程序类目为工具类，优先评估“工具-办公”；
- 不按法律服务平台报审，不要求经营范围含法律咨询的营业执照；
- 不要求律所执业许可证作为小程序类目资质；
- 不要求律师执业资格证作为小程序类目资质；律师材料仅用于产品内部核验；
- 隐私保护指引、用户授权和删除机制。

### 主要风险

| 风险 | 缓解 |
|---|---|
| 未认证身份风险 | 待核验标识、仅本人入口、管理员禁用、后续线索上限 |
| 工具类定位被认为偏法律服务 | 页面文案保持工具属性；不设公开律师市场、平台问答、排名或撮合 |
| 入口参数篡改 | 云函数解析随机短码，客户端不能指定归属 |
| RLS 配置错误 | 默认拒绝、权限反例测试、service role 隔离 |
| 免费环境到期 | 正式试点前升级标准版并验证备份 |
| 数据库连接池耗尽 | 云函数连接池从 3～5 开始并按实例数估算 |
| CloudBase 锁定 | 页面通过云函数和共享类型访问，数据库使用可迁移 SQL |
| 真机行为差异 | 分享卡片和二维码必须在真实微信环境验收 |

### Gate1 前验证

- [ ] Story 与 AC 矩阵完整。
- [ ] `ADR-0001` 与产品规则一致。
- [ ] `ADR-0002` 明确 PostgreSQL 模式和访问边界。
- [ ] `ADR-0003` 明确工具类定位和产品边界。
- [ ] 小程序设计规范已评审。
- [ ] Web 后台 AI 配置方案和 `ADR-0004` 已评审。
- [ ] 入口短码不超过小程序码 `scene` 32 字符限制。
- [ ] 所有公开接口不返回手机号、OpenID、认证材料或内部备注。
- [ ] 所有关键写操作包含审计记录。
- [ ] 推送分支并创建 Draft PR。
- [ ] 第二位 GitHub 账号完成 Gate1 授权评论。

### 实现后验证

- [ ] `npm run typecheck`
- [ ] `npm run lint`
- [ ] `npm run build`
- [ ] `npm run test`
- [ ] CloudBase PostgreSQL migration 执行成功
- [ ] 云函数连接池和事务测试通过
- [ ] RLS 跨用户访问反例测试通过
- [ ] 微信开发者工具编译
- [ ] 真机分享卡片打开指定律师和渠道
- [ ] 真机扫码打开指定律师和渠道
- [ ] 未认证/已认证页面展示正确
- [ ] 跨律师、越权审核和伪造入口全部被拒绝