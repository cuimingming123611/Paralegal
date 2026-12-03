# PR-1: 原生微信小程序律师入口与自助发布

> **Draft status**: Specification ready for human review. Implementation has not started.
>
> **LoopX Goal**: `miniprogram-lawyer-entry-goal`

## Part 1 — Motivation / 动机与业务结果

### 中文

当前原 PRD 要求律师完成认证后才能接收真实咨询，这会让管理员审核成为业务闭环的单点阻塞。本次 PR-1 将“认证”和“可发布、可分享、可承接咨询”解耦：

- 律师注册并补全必要资料后即可发布主页；
- 认证状态异步审核，通过后增加“已认证律师”标识；
- 未认证律师仍可通过本人分享入口进入闭环，但页面必须明确显示“资料待核验”；
- 管理员可以随时禁用账号、下线主页或暂停接单。

本 PR 的可观察结果是：

```text
律师无需等待审核
→ 完成资料并发布主页
→ 创建渠道
→ 分享卡片或二维码
→ 客户打开指定律师页面
→ 系统正确记录律师、渠道和访问来源
```

### English

This PR decouples certification from self-service publishing. A lawyer can publish and share a profile without waiting for manual review, while an unverified profile is explicitly labeled and never represented as verified.

## Part 2 — Approach / 技术与业务方案

### 产品形态

- MVP 使用一个原生微信小程序和一个 AppID。
- 客户公开页放在主包，律师工作台放在分包。
- Web 后台只承担律师认证审核。
- 不使用 H5、WebView、uni-app 或 Taro 承载核心流程。

### 微信原生能力

- `wx.login`：建立微信身份；
- `wx.cloud.callFunction`：调用 CloudBase 云函数；
- `wx.chooseMedia` / `wx.cloud.uploadFile`：上传认证材料；
- `onShareAppMessage` / `onShareTimeline`：分享律师主页和渠道入口；
- `wx.getLaunchOptionsSync`：读取分享和二维码入口；
- `wx.saveImageToPhotosAlbum`：保存渠道二维码；
- `miniprogram-ci`：预览、上传和 CI。

### 分享入口

1. 律师创建渠道后，服务端生成随机 `entryCode`。
2. 分享卡片路径只携带 `entryCode`。
3. 小程序码通过服务端 `wxacode.getUnlimited` 生成，`scene` 也只携带短码。
4. 页面启动后调用服务端 `resolveEntry(entryCode)`。
5. 服务端校验账号、主页、接单和渠道状态，返回律师公开资料、渠道信息和 `entrySessionId`。
6. 客户端不能提交 `lawyerId` 或 `channelId` 来决定归属。

```text
entryCode
  → 服务端入口表
  → lawyerId + channelId
  → 账号/主页/接单/渠道校验
  → PublicLawyerProfile + EntrySession
```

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
| 实现取舍 | `specs/features/miniprogram-lawyer-entry/01-decisions.md` |
| Story 与 AC | `specs/features/miniprogram-lawyer-entry/03-stories.md` |
| TypeScript 契约 | `specs/features/miniprogram-lawyer-entry/04-contract.md` |

### 本 PR 的 5 个 Story

1. `Story-1`：原生小程序基础、微信登录和角色隔离。
2. `Story-2`：律师资料、自助发布和待核验状态。
3. `Story-3`：管理员异步认证审核和认证标识。
4. `Story-4`：渠道创建、分享卡片、小程序码和入口解析。
5. `Story-5`：访问事件和结构化审计。

### 人工重点确认

- [ ] 未认证律师允许通过本人入口接单，是否接受？
- [ ] “资料待核验”提示是否符合业务和合规要求？
- [ ] Web 后台本期只做认证审核，是否足够？
- [ ] 分享短码方案是否能满足渠道统计？
- [ ] 审计范围是否合适，是否需要增加或删除字段？
- [ ] 本 PR 是否只包含律师入口闭环，客户采集放在 PR-2？

## Part 4 — Risks & Verification / 风险与验证

### 主要风险

| 风险 | 缓解 |
|---|---|
| 未认证身份风险 | 待核验标识、仅本人入口、管理员禁用、后续线索上限 |
| 入口参数篡改 | 服务端解析随机短码，客户端不能指定归属 |
| 渠道复用或泄露 | 随机码、渠道状态校验、入口会话、访问事件 |
| 小程序包体过大 | 客户页主包，律师页分包 |
| CloudBase 锁定 | 页面通过服务层调用，不直接依赖数据库集合 |
| 真机行为差异 | 分享卡片和二维码必须在真实微信环境验收 |

### Gate1 前验证

- [ ] Story 与 AC 矩阵完整。
- [ ] `ADR-0001` 与产品规则一致。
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
- [ ] 微信开发者工具编译
- [ ] 真机分享卡片打开指定律师和渠道
- [ ] 真机扫码打开指定律师和渠道
- [ ] 未认证/已认证页面展示正确
- [ ] 跨律师、越权审核和伪造入口全部被拒绝