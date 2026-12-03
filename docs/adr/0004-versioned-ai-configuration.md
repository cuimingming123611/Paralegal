# ADR-0004：AI 配置、提示词和模板采用数据库配置与不可变发布包

- **状态**：Proposed
- **日期**：2026-12-03
- **关联需求**：`REQ-AICONFIG-1`、`REQ-TEMPLATE-1`、`REQ-AI-1`
- **关联文档**：[Web 后台 AI 配置方案](../design/admin-ai-configuration.md)

## 背景

AI 追问和摘要不能依赖散落在云函数代码中的硬编码配置。后台需要能够维护：

- AI 服务商和模型；
- API Key；
- 模型参数；
- 每个案型的提示词；
- 输出 Schema；
- 发布版本。

MVP 暂不建设 KMS、Secret Manager、多层加密密钥体系。

## 决策

1. AI 全局配置保存到 PostgreSQL 的 `ai_settings` 表。
2. `ai_settings` 保存服务商、模型、API Key、Base URL、超时、重试、Token 上限、温度和启用状态。
3. 管理员通过 Web 后台配置和修改 AI 信息。
4. 云函数调用 AI 时，直接读取当前启用的 `ai_settings` 记录并使用其中的 API Key。
5. 管理后台读取配置时，API Key 只返回掩码，不返回完整值。
6. 小程序、律师端和公开接口不能读取 `ai_settings`。
7. 应用日志不得记录 API Key、完整 Authorization Header 或模型请求密钥。
8. `ai_settings` 只允许管理员写操作，通过 RLS 和云函数双重校验。
9. 提示词、案型模板和输出 Schema 仍采用不可变发布包，避免发布过程中配置不一致。
10. 草稿创建时绑定 `ai_release_id`，后续发布新版本不改变已创建草稿。
11. PR-2 使用固定发布包完成 AI 运行时；PR-3 实现后台 AI 配置、预览、发布、恢复和审计。
12. 后续如果安全要求提高，再增加字段加密、KMS 或 Secret Manager，不影响当前业务接口。

## AI 配置读取流程

```text
管理员在 Web 后台填写 AI 配置
→ saveAiSettings 云函数校验管理员身份
→ 写入 ai_settings
→ 后台返回掩码配置

客户发起 AI 追问或摘要
→ AI 云函数读取 active ai_settings
→ 使用数据库中的 API Key 调用模型
→ 服务端校验模型输出
→ 返回结果或降级
```

## 数据安全边界

允许保存：

- provider；
- model；
- api_key；
- base_url；
- temperature；
- max_tokens；
- timeout_ms；
- max_retries；
- enabled；
- created_by / updated_by。

禁止：

- 将完整 API Key 返回给 Web 前端读取接口；
- 将 API Key 传入小程序；
- 将 API Key 写入应用日志；
- 将 API Key 暴露在公开接口或错误信息中；
- 普通律师读取 AI 全局配置。

## 已接受风险

MVP 将 API Key 存在数据库中，数据库备份和导出文件也会包含该字段。

缓解措施：

- 仅管理员可访问；
- 数据库不开放公网；
- 业务接口只返回掩码；
- 日志脱敏；
- 限制数据库备份访问权限；
- 后续再升级字段加密或云密钥服务。

## 否决方案

- 提示词直接写在云函数代码中；
- 单个大文本框承载全部 AI 配置；
- 线上直接覆盖修改；
- 只发布提示词、不发布问题和摘要结构；
- 允许管理员编辑系统安全规则；
- 将完整 API Key 返回给客户端或后台读取接口。

## 后果

- MVP 配置和调用链路简单；
- 管理员可以在后台直接维护 AI 参数；
- API Key 会随数据库备份保存，必须严格限制数据库访问；
- 提示词和模板仍然可版本化、可恢复；
- 后续安全升级不需要改变业务流程。