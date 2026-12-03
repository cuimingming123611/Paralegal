# Quality & Verification Evidence: miniprogram-lawyer-entry

- **Status**: PENDING_EXECUTION
- **Contract Status**: DRAFT (Pending Approval)
- **Implementation Started**: false

## 1. 环境前置

- [ ] 微信小程序已关联 CloudBase 环境
- [ ] 云开发环境数据库类型为 PostgreSQL
- [ ] 云函数环境变量已配置 PostgreSQL 连接参数
- [ ] RLS 默认拒绝策略已启用
- [ ] CloudBase 云存储权限已配置
- [ ] 管理后台静态托管环境已建立
- [ ] 免费体验环境资源点充足
- [ ] 正式试点前已确认标准版预算
- [ ] 小程序设计规范和 AI 配置方案已完成人类评审

## 2. 待执行门禁

- [ ] `npm run typecheck`
- [ ] `npm run lint`
- [ ] `npm run build`
- [ ] `npm run test`
- [ ] LoopX `change-quality` strict receipt
- [ ] 微信开发者工具编译和预览
- [ ] CloudBase PostgreSQL migration 执行成功
- [ ] 云函数 `pg` 连接池和事务测试通过
- [ ] RLS 跨用户访问反例测试通过
- [ ] 设计 token、基础组件和关键页面视觉验收
- [ ] 真机分享卡片验收
- [ ] 真机渠道二维码扫码验收
- [ ] 未认证/已认证公开页展示验收
- [ ] 跨律师、伪造入口和越权审核安全验收

## 3. 当前阶段

本次只提交 PR-1 的需求、决策、Story 和契约供人类评审。尚未开始编码，以上验证项将在 Gate1 通过后执行并回写。