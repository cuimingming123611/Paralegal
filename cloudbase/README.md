# CloudBase PostgreSQL 环境配置

## 创建环境

使用小程序 AppID `wxecec8a33d04aef3a` 在微信开发者工具中创建云开发环境。

**数据库类型必须选择 PostgreSQL。创建后不可切换。**

## 需要记录的信息

- 云开发环境 ID
- 云函数可用的 PostgreSQL 连接参数
- 管理员测试账号

## 不得提交

- 小程序 AppSecret
- PostgreSQL 密码
- CloudBase service role / 后端 API Key
- AI 服务商 API Key

环境 ID 不是密钥，可以提交到 `apps/miniprogram/config/cloud-env.ts`。