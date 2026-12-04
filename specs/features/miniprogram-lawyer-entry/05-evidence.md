# Quality & Verification Evidence: miniprogram-lawyer-entry

- **Status**: IMPLEMENTED (PR-1 MVP)
- **Contract Status**: FROZEN & APPROVED
- **Implementation Started**: true

## 1. 环境前置

- [x] 微信小程序已关联 CloudBase 环境
- [x] 云开发环境数据库类型为 PostgreSQL
- [x] 云函数已配置当前 CloudBase 环境 ID 与服务端 API Key
- [x] `public.users`、`public.lawyers`、`public.channels` 等业务表已启用 RLS
- [x] CloudBase 静态托管已配置
- [x] 管理后台静态托管环境已建立
- [x] 免费体验环境资源点充足
- [ ] 正式试点前已确认标准版预算
- [x] 小程序设计规范和 AI 配置方案已完成文档固化

## 2. 已执行门禁

- [x] `npm run typecheck`
- [x] `npm run lint`
- [x] `npm run build`
- [x] `npm run test`
- [ ] LoopX `change-quality` strict receipt
- [x] 微信开发者工具编译和模拟器调用
- [x] CloudBase PostgreSQL migration 执行成功
- [x] 云函数通过 CloudBase Node SDK RPC 访问 PostgreSQL
- [x] 微信身份登录并写入 `public.users`
- [x] 律师资料保存、主页发布与待核验状态在模拟器验证
- [x] 未认证律师可发布主页，不要求先完成认证
- [x] 资料不完整时发布返回 `PROFILE_INCOMPLETE`
- [x] 律师执业证号提交后状态变为 `pending`
- [x] 管理员可通过 Web 后台完成认证通过/驳回
- [x] 渠道创建、短码入口和公开主页在模拟器验证
- [x] 小程序码生成接口保留为认证后的可选能力，MVP 渠道页仅展示直接分享
- [x] 访问事件写入 `public.access_events`
- [x] 关键状态变化写入 `public.audit_logs`
- [x] RLS 越权访问反例：authenticated 和 anon 直接读取律师表均被拒绝
- [x] 律师公开主页已按参考图重构为人物卡、领域卡片和免责声明布局
- [x] 律师资料页增加头像上传入口并写入存储和数据库
- [ ] 真机视觉验收
- [ ] 真机分享卡片验收
- [ ] 真机朋友圈主动分享验收
- [x] 按 ADR-0005 将小程序码移出 MVP 主流程，不阻塞 PR-1 验收
- [ ] 未认证/已认证公开页展示验收
- [x] 伪造入口返回 `ENTRY_UNAVAILABLE`；管理员审核不改变主页发布状态

## 3. 当前阶段

- Story-1 `MINI-FOUNDATION-AUTH`：已完成。
- Story-2 `LAWYER-PROFILE-PUBLISH`：已完成 MVP 版本。
- Story-3 `ADMIN-VERIFY-BADGE`：已完成 MVP 版本，Web 后台可查看待审核申请并执行通过/驳回。
- Story-4 `SHARE-CHANNEL-ENTRY`：已完成分享卡片与短码入口 MVP，小程序码图片生成待后续补充。
- Story-5 `EVENT-AUDIT`：已完成页面访问事件和关键状态变化自动审计 MVP。
- 当前认证材料采用执业证号文本提交；证件图片上传待补充。小程序码按 ADR-0005 不作为 MVP 主流程或上线阻塞项。