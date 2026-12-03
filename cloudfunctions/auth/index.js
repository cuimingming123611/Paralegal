const cloud = require('wx-server-sdk');
const tcb = require('@cloudbase/node-sdk');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

let database = null;

function failure(code, message) {
  return { ok: false, error: { code, message } };
}

function getDatabase() {
  if (database) {
    return database;
  }

  const envId = process.env.PARALEGAL_CLOUDBASE_ENV_ID;
  const apiKey = process.env.PARALEGAL_CLOUDBASE_API_KEY;
  if (!envId || !apiKey) {
    return null;
  }

  database = tcb.init({ env: envId, accessKey: apiKey }).rdb();
  return database;
}

function diagnosticSuffix(error) {
  const code = error && (error.code || error.name);
  return code ? `（${code}）` : '';
}

exports.main = async () => {
  const { OPENID, UNIONID } = cloud.getWXContext();

  if (!OPENID) {
    return failure('UNAUTHENTICATED', '无法获取当前微信身份');
  }

  const db = getDatabase();
  if (!db) {
    console.error('[auth] missing PARALEGAL_CLOUDBASE_ENV_ID or PARALEGAL_CLOUDBASE_API_KEY');
    return failure('CONFIGURATION_ERROR', '登录服务尚未完成配置');
  }

  try {
    const { data, error } = await db.rpc('upsert_user', {
      p_openid: OPENID,
      p_unionid: UNIONID || null,
    });

    if (error) {
      console.error('[auth] database rpc failed', error.code || 'unknown');
      return failure('INTERNAL_ERROR', `登录服务暂不可用${diagnosticSuffix(error)}`);
    }

    const row = Array.isArray(data) ? data[0] : data;
    if (!row || !row.id || !row.role) {
      console.error('[auth] unexpected database response');
      return failure('INTERNAL_ERROR', '登录响应格式不正确');
    }

    return {
      ok: true,
      data: {
        userId: row.id,
        role: row.role,
        lawyerId: row.lawyer_id || null,
      },
    };
  } catch (error) {
    console.error('[auth] request failed', error && error.name ? error.name : 'unknown');
    return failure('INTERNAL_ERROR', `登录服务暂不可用${diagnosticSuffix(error)}`);
  }
};