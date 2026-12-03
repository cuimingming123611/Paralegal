# Feature Contract & Tasks: miniprogram-lawyer-entry

- **Contract-Status**: DRAFT (Pending Approval)
- **Feature Branch**: `feature/miniprogram-lawyer-entry`
- **LoopX Goal**: `miniprogram-lawyer-entry-goal`
- **Scope**: `apps/miniprogram/**`, `apps/admin-web/**`, `cloudfunctions/**`, `database/migrations/**`, `cloudbase/**`, `packages/shared/**`, `tests/**`, `docs/prd/paralegal-mvp.md`, `docs/adr/0001-self-service-publishing-before-certification.md`, `docs/adr/0002-cloudbase-postgresql-mvp.md`, `docs/adr/0003-tools-category-and-product-boundary.md`, `docs/adr/0004-versioned-ai-configuration.md`, `docs/design/cloudbase-operating-baseline.md`, `docs/design/miniprogram-design-system.md`, `docs/design/admin-ai-configuration.md`, `specs/features/miniprogram-lawyer-entry/**`
- **依赖顺序**: `Story-1` -> `Story-2` -> `Story-3` / `Story-4` -> `Story-5`
- **引用**: `REQ-ENTRY-1`, `REQ-POSITION-1`, `REQ-DESIGN-1`, `REQ-LAWYER-1`, `REQ-LAWYER-2`, `REQ-LAWYER-3`, `REQ-ADMIN-1`, `REQ-SHARE-1`, `REQ-SHARE-2`, `REQ-SHARE-3`, `REQ-EVENT-1`, `REQ-AUDIT-1`, `ADR-0001`, `ADR-0002`, `ADR-0003`, `ADR-0004`

## 1. 契约冻结 (TypeScript Interfaces & Invariants)

```typescript
export type AccountStatus = 'active' | 'disabled';
export type VerificationStatus = 'not_submitted' | 'pending' | 'verified' | 'rejected';
export type ProfileStatus = 'draft' | 'published' | 'offline';
export type IntakeStatus = 'open' | 'paused';
export type ChannelKind =
  | 'official_account'
  | 'video_channel'
  | 'douyin'
  | 'xiaohongshu'
  | 'moments'
  | 'wechat_group'
  | 'offline'
  | 'custom';
export type ActorType = 'client' | 'lawyer' | 'admin' | 'system';
export type CloudBaseDatabaseMode = 'postgresql';

export type JsonPrimitive = string | number | boolean | null;
export type JsonValue = JsonPrimitive | JsonValue[] | { [key: string]: JsonValue };

export interface CloudFunctionContext {
  openid: string;
  appid: string;
  unionid: string | null;
}

export interface SessionIdentity {
  userId: string;
  role: 'client' | 'lawyer' | 'admin';
  lawyerId: string | null;
}

export interface LawyerProfileDraft {
  lawyerId: string;
  displayName: string;
  firmName: string;
  city: string;
  practiceAreas: string[];
  bio: string;
  contactPhone: string | null;
  accountStatus: AccountStatus;
  verificationStatus: VerificationStatus;
  profileStatus: ProfileStatus;
  intakeStatus: IntakeStatus;
  enabledCaseTypes: string[];
}

export interface PublishEligibility {
  canPublish: boolean;
  missingFields: string[];
  enabledCaseTypeCount: number;
  reasons: string[];
  verificationRequired: false;
}

export interface PublishProfileResult {
  profileStatus: 'published';
  publishedAt: string;
  verificationStatus: VerificationStatus;
  verifiedBadge: boolean;
}

export interface PublicLawyerProfile {
  lawyerCode: string;
  displayName: string;
  firmName: string;
  city: string;
  practiceAreas: string[];
  bio: string;
  verified: boolean;
  verificationLabel: 'verified' | 'pending_verification' | 'unverified';
  intakeStatus: IntakeStatus;
  enabledCaseTypes: string[];
}

export interface CreateChannelCommand {
  name: string;
  kind: ChannelKind;
}

export interface ChannelSummary {
  channelId: string;
  name: string;
  kind: ChannelKind;
  shareCode: string;
  status: 'active' | 'disabled';
  createdAt: string;
}

export interface ChannelShareResult {
  channel: ChannelSummary;
  sharePath: string;
  qrCodeAvailable: boolean;
}

export interface ResolveEntryInput {
  entryCode: string;
}

export interface EntryResolution {
  entrySessionId: string;
  lawyer: PublicLawyerProfile;
  channel: {
    channelId: string;
    name: string;
    kind: ChannelKind;
  };
}

export interface ReviewVerificationCommand {
  lawyerId: string;
  decision: 'approve' | 'reject';
  reason: string | null;
}

export interface TrackEventCommand {
  eventName:
    | 'professional_page_view'
    | 'channel_page_view'
    | 'case_type_click';
  entrySessionId: string;
  caseType: string | null;
  occurredAt: string;
}

export interface AuditEvent {
  auditId: string;
  occurredAt: string;
  actorType: ActorType;
  actorId: string;
  action: string;
  targetType: string;
  targetId: string;
  before: Record<string, JsonValue> | null;
  after: Record<string, JsonValue> | null;
  reason: string | null;
  requestId: string;
  result: 'success' | 'denied' | 'failed';
}

export type ApiErrorCode =
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'PROFILE_INCOMPLETE'
  | 'ACCOUNT_DISABLED'
  | 'PROFILE_UNAVAILABLE'
  | 'ENTRY_UNAVAILABLE'
  | 'CHANNEL_DISABLED'
  | 'INVALID_INPUT'
  | 'CONFLICT';

export type ApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: ApiErrorCode; message: string; requestId: string } };
```

### 1.1 不可变不变量

1. **INV-1 发布与认证解耦**：`publishProfile` 仅在账号正常、必填资料完整、至少一个案型启用时成功；认证状态 `verificationStatus` 不参与发布判断。
2. **INV-2 认证标识真实性**：只有 `verificationStatus === 'verified'` 时，公开接口才能返回 `verified=true`；`pending` 返回 `pending_verification`，`not_submitted` 和 `rejected` 返回 `unverified`。
3. **INV-3 接单资格**：后续线索创建必须满足账号正常、主页已发布、接单开放和对应案型启用；本 PR 暴露同一资格判断供公开页使用。
4. **INV-4 入口归属不可伪造**：小程序端只允许提交 `entryCode`，不得由客户端提交或覆盖 `lawyerId`、`channelId`。
5. **INV-5 入口唯一性**：一个有效 `entryCode` 只能解析到一个律师和一个渠道；不存在、停用或主页不可用时返回 `ENTRY_UNAVAILABLE`。
6. **INV-6 入口会话**：`entrySessionId` 必须绑定当前 OpenID、律师、渠道和过期时间；过期后需重新解析入口。
7. **INV-7 租赁隔离**：律师写操作只能修改当前登录 OpenID 对应的 `lawyerId`，客户端提交的其他 `lawyerId` 一律忽略并拒绝。
8. **INV-8 审核边界**：管理员审核只更新认证状态、审核原因和认证标识，不改变主页内容和发布状态。
9. **INV-9 审计原子性**：主页发布、认证审核、账号禁用、主页下线和渠道状态变更必须在同一业务事务内写入审计记录。
10. **INV-10 数据最小化**：公开接口和事件不得返回或记录手机号全文、认证材料地址、OpenID、内部审核备注和后续案情正文。
11. **INV-11 二维码长度**：`wxacode.getUnlimited` 使用的 `scene` 总长度不得超过微信限制的 32 个字符。
12. **INV-12 幂等性**：创建渠道、发布主页和认证审核必须支持请求幂等，不得因重复点击产生重复渠道或重复审计事实。
13. **INV-13 PostgreSQL 环境**：云开发环境必须是 `postgresql` 模式；文档型数据库环境不得作为本项目正式环境。
14. **INV-14 环境不可切换**：数据库类型在云开发环境创建后不可更改，开发和正式环境都必须从 PostgreSQL 模式创建。
15. **INV-15 身份来源**：云函数必须从微信云开发上下文读取 OpenID；不得使用客户端传入的 OpenID、用户 ID 或律师 ID 作为可信身份。
16. **INV-16 RLS 默认拒绝**：PostgreSQL 表启用 RLS；未配置明确 Policy 的角色不得访问业务表。service role、数据库密码和后端 API Key 不得进入小程序。
17. **INV-17 SQL 安全**：云函数通过环境变量配置 `PGHOST`、`PGPORT`、`PGDATABASE`、`PGUSER`、`PGPASSWORD`；所有 SQL 使用参数占位符，连接池上限从 3～5 起步。
18. **INV-18 写操作边界**：律师资料发布、认证审核、渠道状态、事件和审计等关键写操作必须经过云函数；客户端只允许在 RLS 保护下执行明确的只读查询。
19. **INV-19 工具定位边界**：小程序按工具类定位，优先评估“工具-办公”；页面不得以平台名义提供法律意见，不得建设公开律师市场、搜索、排名、推荐或撮合服务。

## 2. AC 矩阵

| AC | Story | 覆盖 REQ / ADR | 验收断言 |
|---|---|---|---|
| **AC-1** | `Story-1` | `REQ-ENTRY-1`, `REQ-POSITION-1`, `REQ-DESIGN-1`, `REQ-LAWYER-1`, `ADR-0002` | 一个原生微信小程序可通过 `wx.login` 建立会话；律师分包只在律师角色下可进入；服务端拒绝跨账号读取和修改律师资料 |
| **AC-2** | `Story-2` | `REQ-LAWYER-1`, `REQ-LAWYER-2`, `ADR-0001` | 注册律师资料完整时可自行发布；认证状态为 `not_submitted/pending/rejected` 时仍可发布；缺必填字段时返回 `PROFILE_INCOMPLETE` |
| **AC-3** | `Story-3` | `REQ-LAWYER-3`, `REQ-ADMIN-1` | 管理员可通过或驳回认证；通过后公开页返回 `verified=true`；驳回或未认证时返回 `verified=false` 且不展示认证标识；审核不改变主页状态 |
| **AC-4** | `Story-4` | `REQ-SHARE-1`, `REQ-SHARE-2`, `REQ-SHARE-3` | 律师可创建唯一渠道并生成分享路径和二维码；分享卡片与二维码使用同一短码解析到同一律师和渠道；分享路径、场景参数和重复打开均不改变归属 |
| **AC-5** | `Story-5` | `REQ-EVENT-1`, `REQ-AUDIT-1` | 主页访问、渠道访问和案型点击可按入口会话记录；认证审核、发布、禁用、下线和渠道状态变化均产生结构化审计记录 |
| **AC-6** | `Story-2`, `Story-3` | `REQ-LAWYER-2`, `REQ-LAWYER-3`, `ADR-0001` | 未认证主页显示透明的未认证/待核验状态；只有 `verificationStatus=verified` 的页面才显示“已认证律师”；管理员禁用后主页不可访问 |
| **AC-7** | `Story-4`, `Story-5` | `REQ-SHARE-2`, `REQ-SHARE-3` | 篡改 `lawyerId/channelId`、使用他人入口、停用渠道、下线主页和禁用账号均不能绕过服务端解析与校验 |
| **AC-8** | `Story-3`, `Story-5` | `REQ-AUDIT-1` | 每条关键审计记录包含操作者类型、操作者 ID、动作、目标、前后状态、结果和请求 ID；审计不包含敏感正文且不能由客户端修改 |
| **AC-9** | `Story-1` | `REQ-POSITION-1`, `ADR-0003` | 小程序按工具类报审，优先“工具-办公”；页面文案和导航不表现为法律服务平台或公开律师市场，不提供平台法律意见、律师排名、推荐或撮合 |
| **AC-10** | `Story-1`, `Story-2`, `Story-4` | `REQ-DESIGN-1` | 客户页和律师页使用统一设计 token、基础组件、原生导航和安全区；关键页面覆盖空状态、加载、错误、弱网和真机验收 |

### Negative Invariants

- 非管理员不能调用认证审核接口。
- 律师不能审核自己的认证。
- 已被禁用账号不能发布主页或保持接单开放。
- 未发布主页不能返回成功入口解析。
- 伪造、过期或停用的 `entryCode` 必须返回 `ENTRY_UNAVAILABLE`。
- 二维码 `scene` 超过 32 字符必须阻止生成。
- 手机号、认证材料和 OpenID 不得出现在公开页响应。
- 重复点击发布、创建渠道和审核请求不得产生重复审计事实。

### 2.1 跨 PR AI 配置边界

AI 配置和提示词编辑不在 PR-1 编码范围内。PR-1 只固化：

- AI 配置的信息架构；
- 不可变发布包和草稿版本绑定规则；
- 固定安全规则、业务提示词和输出 Schema 的分层；
- API Key 明文不得进入数据库、客户端、后台页面或日志；管理员可通过受控云函数写入加密密文，后台只显示状态和不可逆指纹；
- 加密主密钥只存在云函数环境变量，生产阶段优先升级腾讯云 KMS 或 Secret Manager；
- PR-2 使用固定发布包，PR-3 实现后台配置、预览、发布和恢复。

详细方案见 `docs/design/admin-ai-configuration.md` 和 `docs/adr/0004-versioned-ai-configuration.md`。本 PR 不冻结 AI 运行时的实现接口。
## 3. Verification Plan

| 维度 | 验证内容 | 预期证据 |
|---|---|---|
| Unit | 状态机、发布资格、认证标识、入口解析、入口会话、审计字段、幂等键 | Vitest 单测全部通过，覆盖正反例 |
| Integration | CloudBase PostgreSQL 测试环境、云函数调用、RLS、SQL 事务、管理员审核、主页发布、渠道创建、事件写入 | 集成测试连接 PostgreSQL 模式测试环境并通过 |
| UI / E2E | 律师注册、资料填写、发布、渠道创建、分享卡、二维码、公开页展示 | 微信开发者工具自动化和真机手工验收记录 |
| Security | 跨律师写入、越权审核、伪造入口、失效入口、敏感字段泄露、重复提交 | 安全用例全部通过，无 High/Medium 缺陷 |
| Manual / Real WeChat | 分享卡片、群聊打开、二维码扫码、未认证提示、管理员审核后标识变化、设计规范和弱网状态 | 真机截图或录屏证据，绑定测试版本号 |

### 3.1 执行命令

```text
npm run typecheck
npm run lint
npm run build
npm run test
```

### 3.2 Real-vs-Mock 边界

- 微信登录：单测使用 Contract Fake 的 `wx.login`/`jscode2session`；真机验收使用真实微信测试号。
- 分享和二维码：自动化可验证路径和短码；最终必须在真实微信环境完成分享卡片和扫码验证。
- 管理员审核：集成测试使用 CloudBase PostgreSQL 测试环境；真机验收使用测试管理员账号。
- PostgreSQL：集成测试使用真实 PostgreSQL 协议连接；禁止用内存数据库代替 RLS 和事务验证。

## 4. Story 执行表

| Story ID | Required Write Scope | Depends On | Validation Command |
|---|---|---|---|
| `Story-1` | `apps/miniprogram/app.*`, `apps/miniprogram/services/**`, `cloudfunctions/auth/**`, `database/migrations/001_*`, `cloudbase/**`, `packages/shared/**`, `tests/unit/foundation/**` | - | `npm run test` |
| `Story-2` | `apps/miniprogram/packages/lawyer/pages/home/**`, `apps/miniprogram/packages/lawyer/pages/profile/**`, `apps/miniprogram/packages/lawyer/pages/verification/**`, `cloudfunctions/lawyer/**`, `database/migrations/002_*`, `packages/shared/lawyer/**`, `tests/unit/lawyer/**` | `Story-1` | `npm run test` |
| `Story-3` | `apps/admin-web/**`, `cloudfunctions/admin/**`, `database/migrations/003_*`, `packages/shared/admin/**`, `tests/unit/admin/**` | `Story-1`, `Story-2` | `npm run test` |
| `Story-4` | `apps/miniprogram/pages/public/**`, `apps/miniprogram/packages/lawyer/pages/channels/**`, `cloudfunctions/entry/**`, `database/migrations/004_*`, `packages/shared/entry/**`, `tests/unit/entry/**` | `Story-2` | `npm run test` |
| `Story-5` | `cloudfunctions/events/**`, `cloudfunctions/audit/**`, `database/migrations/005_*`, `packages/shared/events/**`, `packages/shared/audit/**`, `tests/unit/events/**`, `tests/integration/**` | `Story-3`, `Story-4` | `npm run test` |

## 5. 任务清单 (Tasks)

- [ ] `t1` (`Story-1`): 初始化原生小程序、设计 token 和基础组件、分包、共享类型、CloudBase PostgreSQL 环境、RLS 基线和登录会话。
- [ ] `t2` (`Story-2`): 实现律师资料、发布资格、自助发布和待核验公开状态。
- [ ] `t3` (`Story-3`): 实现管理员登录、认证审核、认证标识与基础审核页面。
- [ ] `t4` (`Story-4`): 实现渠道创建、分享卡片、小程序码、入口短码和入口会话。
- [ ] `t5` (`Story-5`): 实现访问事件、结构化审计和事务一致性测试。
- [ ] `t6` (`Story-1`~`Story-5`): 完成四大门禁、真机分享/扫码验收和安全反例验证。

## 6. 依赖与风险

### 6.1 外部依赖

- 微信小程序 AppID、测试号和开发者权限；
- PostgreSQL 模式的微信云开发环境和环境 ID；
- 官方计费基线：https://cloud.tencent.com/document/product/876/127357；
- CloudBase 免费体验环境用于开发，正式试点升级标准版；
- 管理员测试账号；
- CloudBase PostgreSQL 连接参数，仅保存在云函数环境变量；
- 小程序码生成所需 AppSecret，仅保存在云函数环境变量；
- 小程序主体认证、备案和“工具-办公”类目；不要求法律服务类目资质。

### 6.2 主要风险

1. 未认证律师接收咨询可能被滥用：通过待核验标识、仅本人渠道入口、账号禁用和后续线索上限控制。
2. CloudBase 供应商锁定：页面通过云函数和共享类型访问业务能力，数据库结构使用可迁移 SQL。
3. 免费环境到期：小程序发布后免费环境通常仅保留到上线后第 15 天，正式试点前升级标准版并验证备份。
4. 分享参数被伪造：服务端短码解析，客户端不参与归属计算。
5. RLS 或云函数权限配置错误：默认拒绝、权限反例测试和 service role 隔离。
6. 数据库连接池耗尽：云函数连接池从 3～5 开始并按实例数估算。
7. 二维码和分享在开发者工具中的行为与真机不同：合并前必须真机验收。
8. 单小程序包体增长：客户页放主包，律师页放分包，控制主包资源。
### 6.3 回滚

- 小程序版本：回退到上一个线上版本。
- 云函数：按环境恢复上一版本。
- 数据：认证和发布状态均为增量字段，不删除已有资料；标准版使用 7 天数据回档，回滚时停止新入口解析并保留既有数据。
- 数据库结构：通过 SQL migration 前滚/回滚，禁止依赖控制台不可追溯修改。
