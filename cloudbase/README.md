# CloudBase PostgreSQL 环境配置

## 当前环境

- 小程序 AppID：`wxecec8a33d04aef3a`
- 云开发环境 ID：`related-locust-d3gmlhtu4538143ea`
- 数据库类型：PostgreSQL（创建后不可切换）

环境 ID 已写入 `apps/miniprogram/config/cloud-env.ts`。

## 1. 执行数据库迁移

打开微信开发者工具 → 云开发控制台 → 数据库 → SQL 编辑器，执行：

```text
database/migrations/001_users_and_auth.sql
```

该迁移会创建：

- `public.users`；
- 用户角色约束；
- 用户索引；
- RLS 默认拒绝策略。

## 2. 配置云函数环境变量

在 CloudBase 控制台为 `auth` 云函数配置：

```text
PGHOST=<PostgreSQL 主机>
PGPORT=5432
PGDATABASE=postgres
PGUSER=<应用数据库用户>
PGPASSWORD=<应用数据库密码>
PGPOOL_MAX=5
PGSSL=true
```

不要将 `PGPASSWORD` 提交到 Git 仓库、聊天记录或小程序代码。

## 3. 部署认证云函数

在微信开发者工具中：

```text
cloudfunctions/auth
→ 右键
→ 上传并部署：云端安装依赖
```

部署后，小程序启动时调用 `auth` 云函数，通过云开发上下文获取 OpenID 并返回用户会话。

## 4. 验证

1. 微信开发者工具编译无错误；
2. 打开小程序后云函数调用成功；
3. `public.users` 新增当前微信用户记录；
4. 重复打开不会新增重复用户；
5. 普通未登录请求无法获得 OpenID 会话；
6. 小程序端无法直接写入 `users` 表。

## 不得提交

- 小程序 AppSecret；
- PostgreSQL 密码；
- CloudBase service role / 后端 API Key；
- AI 服务商 API Key。

环境 ID 不是密钥，可以提交到 `apps/miniprogram/config/cloud-env.ts`。