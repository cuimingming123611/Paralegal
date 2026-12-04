# CloudBase PostgreSQL 环境配置

## 当前环境

- 小程序 AppID：`wxecec8a33d04aef3a`
- 云开发环境 ID：`fragile-skink-d8g4wbcf62c03c03d`
- 数据库类型：PostgreSQL
- PostgreSQL 实例：`postgres-dg0i36cu`
- 当前实例为共享型微型实例，不开放 TCP 外网或内网直连地址

## 1. 数据库迁移

迁移文件位于 `cloudbase/migrations/`，当前已执行：

- `20261203160000_users_and_auth.sql`
- `20261203190000_lawyers.sql`
- `20261203200000_lawyer_profile_null_fix.sql`
- `20261203203000_verification_submission.sql`

已创建：

- `public.users`
- `public.lawyers`
- 用户与律师角色约束
- RLS 策略
- `public.upsert_user` RPC
- 律师资料读取、保存与发布 RPC
- 认证提交 RPC

执行待应用迁移：

```bash
tcb db pg migration up -e fragile-skink-d8g4wbcf62c03c03d
```

## 2. 云函数

当前已部署：

- `auth`：微信身份登录与用户落库；
- `lawyer`：律师资料读取、保存、发布和认证提交。

两个云函数均通过 `@cloudbase/node-sdk` 访问 PostgreSQL。由于共享型实例不提供 TCP 直连地址，云函数使用 CloudBase API Key 访问当前环境：

```js
const tcb = require('@cloudbase/node-sdk');
const database = tcb.init({
  env: process.env.PARALEGAL_CLOUDBASE_ENV_ID,
  accessKey: process.env.PARALEGAL_CLOUDBASE_API_KEY,
}).rdb();
```

所需云函数环境变量：

```text
PARALEGAL_CLOUDBASE_ENV_ID
PARALEGAL_CLOUDBASE_API_KEY
```

API Key 只配置在云函数环境变量中，不写入源码、不写入数据库、不提交到 Git。

## 3. 部署

云函数配置位于项目根目录的 `cloudbaserc.json`。

当前环境只允许 Node.js 24。Node.js 24 不支持云端安装依赖，因此部署前需分别进入函数目录安装生产依赖：

```bash
cd cloudfunctions/auth
npm install --omit=dev

cd ../lawyer
npm install --omit=dev
```

然后从项目根目录部署：

```bash
tcb fn deploy auth -e fragile-skink-d8g4wbcf62c03c03d --force
tcb fn deploy lawyer -e fragile-skink-d8g4wbcf62c03c03d --force
```

## 4. 验证

1. 小程序启动后调用 `auth`；
2. 云函数通过 `upsert_user` 创建或更新当前微信用户；
3. 重复打开不会新增重复用户；
4. 律师资料可保存、发布，未认证状态不阻塞发布；
5. 资料不完整时发布返回 `PROFILE_INCOMPLETE`；
6. 提交律师执业证号后认证状态变为 `pending`；
7. 律师工作台显示当前身份、主页状态和认证状态；
8. 日志不输出 CloudBase API Key、AppSecret 或数据库凭证。

## 不得提交

- 小程序 AppSecret；
- CloudBase API Key；
- AI 服务商 API Key。