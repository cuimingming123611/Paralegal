const cloud = require('wx-server-sdk');
const { Pool } = require('pg');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const pool = new Pool({
  host: process.env.PGHOST,
  port: Number(process.env.PGPORT || 5432),
  database: process.env.PGDATABASE || 'postgres',
  user: process.env.PGUSER,
  password: process.env.PGPASSWORD,
  ssl: process.env.PGSSL === 'false' ? false : { rejectUnauthorized: false },
  max: Number(process.env.PGPOOL_MAX || 5),
  idleTimeoutMillis: 30000,
});

function failure(code, message) {
  return { ok: false, error: { code, message } };
}

exports.main = async () => {
  const { OPENID, UNIONID } = cloud.getWXContext();

  if (!OPENID) {
    return failure('UNAUTHENTICATED', '无法获取当前微信身份');
  }

  if (!process.env.PGHOST || !process.env.PGUSER || !process.env.PGPASSWORD) {
    return failure('CONFIGURATION_ERROR', '数据库连接尚未配置');
  }

  const client = await pool.connect();

  try {
    await client.query('begin');

    const result = await client.query(
      `insert into public.users (openid, unionid, role)
       values ($1, $2, 'client')
       on conflict (openid) do update
       set unionid = coalesce(excluded.unionid, public.users.unionid),
           updated_at = now()
       returning id, role, lawyer_id`,
      [OPENID, UNIONID || null],
    );

    await client.query('commit');
    const row = result.rows[0];

    return {
      ok: true,
      data: {
        userId: row.id,
        role: row.role,
        lawyerId: row.lawyer_id || null,
      },
    };
  } catch (error) {
    await client.query('rollback');
    console.error('[auth] login failed', error && error.code ? error.code : 'unknown');
    return failure('INTERNAL_ERROR', '登录服务暂不可用');
  } finally {
    client.release();
  }
};