const cloud = require('wx-server-sdk');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const DEFAULT_ENV_ID = 'related-locust-d3gmlhtu4538143ea';

function failure(code, message) {
  return { ok: false, error: { code, message } };
}

exports.main = async () => {
  const { OPENID, UNIONID } = cloud.getWXContext();

  if (!OPENID) {
    return failure('UNAUTHENTICATED', '无法获取当前微信身份');
  }

  const envId = process.env.CLOUDBASE_ENV_ID || DEFAULT_ENV_ID;
  const apiKey = process.env.CLOUDBASE_API_KEY;

  if (!apiKey) {
    return failure('CONFIGURATION_ERROR', 'CloudBase API Key 尚未配置');
  }

  try {
    const response = await fetch(
      `https://${envId}.api.tcloudbasegateway.com/v1/rdb/rest/rpc/upsert_user`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          p_openid: OPENID,
          p_unionid: UNIONID || null,
        }),
      },
    );

    const payload = await response.json();

    if (!response.ok) {
      console.error('[auth] database rpc failed', response.status, payload && payload.code);
      return failure('INTERNAL_ERROR', '登录服务暂不可用');
    }

    const row = Array.isArray(payload) ? payload[0] : payload;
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
    return failure('INTERNAL_ERROR', '登录服务暂不可用');
  }
};