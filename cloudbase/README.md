# CloudBase PostgreSQL 环境配置

## 当前环境

- 小程序 AppID：`wxecec8a33d04aef3a`
- 云开发环境 ID：`related-locust-d3gmlhtu4538143ea`
- 数据库类型：PostgreSQL（创建后不可切换）
- 当前微型实例不开放外网，也不提供内网直连地址
- 认证函数改用 CloudBase PostgreSQL HTTP API，不直接连接 5432 端口

## 1. 创建 CloudBase API Key

在 CloudBase 控制台找到 API Key / 服务端密钥创建入口，创建一个服务端 API Key。

该 Key 只能用于云函数，不能写入小程序或提交到 Git。

## 2. 配置 auth 云函数环境变量

在 `auth` 云函数的配置中设置：

```text
CLOUDBASE_ENV_ID=related-locust-d3gmlhtu4538143ea
CLOUDBASE_API_KEY=<CloudBase 服务端 API Key>
```

## 3. 执行数据库迁移

在 PostgreSQL SQL 编辑器中执行：

```text
database/migrations/001_users_and_auth.sql
```

该迁移会创建：

- `public.users`；
- 用户角色约束；
- 用户索引；
- RLS 策略；
- `public.upsert_user` RPC，用于按 OpenID 幂等创建/更新用户。

## 4. 部署认证云函数

在微信开发者工具中：

```text
cloudfunctions/auth
→ 右键
→ 上传并部署：云端安装依赖
```

## 5. 验证

1. 小程序启动后调用 `auth`；
2. 云函数通过 HTTP API 调用 `upsert_user`；
3. `public.users` 新增当前微信用户；
4. 重复打开不会新增重复用户；
5. 日志不输出 API Key 或完整 OpenID。

## 不得提交

- 小程序 AppSecret；
- CloudBase API Key；
- AI 服务商 API Key。