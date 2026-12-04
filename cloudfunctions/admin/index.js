const crypto = require('crypto');
const tcb = require('@cloudbase/node-sdk');

let database = null;

function getDatabase() {
  if (database) return database;
  const envId = process.env.PARALEGAL_CLOUDBASE_ENV_ID;
  const apiKey = process.env.PARALEGAL_CLOUDBASE_API_KEY;
  if (!envId || !apiKey) return null;
  database = tcb.init({ env: envId, accessKey: apiKey }).rdb();
  return database;
}

function tokenMatches(candidate) {
  const expected = process.env.PARALEGAL_ADMIN_TOKEN;
  if (!expected || typeof candidate !== 'string') return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(candidate);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

async function callRpc(functionName, args) {
  const db = getDatabase();
  if (!db) return { ok: false, errorCode: 'CONFIGURATION_ERROR' };
  const { data, error } = await db.rpc(functionName, args);
  if (error) return { ok: false, errorCode: 'INTERNAL_ERROR' };
  return Array.isArray(data) ? data[0] : data;
}

function failure(code, message) {
  return { ok: false, error: { code, message } };
}

function httpResponse(payload, statusCode = 200) {
  return {
    statusCode,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type, X-Admin-Token',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
    },
    body: JSON.stringify(payload),
  };
}

exports.main = async (event) => {
  const isHttp = Boolean(event && (event.httpMethod || event.requestContext));
  if (isHttp && event.httpMethod === 'OPTIONS') {
    return httpResponse({ ok: true });
  }

  let payload = event || {};
  let headers = {};
  if (isHttp) {
    headers = Object.fromEntries(
      Object.entries(event.headers || {}).map(([key, value]) => [key.toLowerCase(), value]),
    );
    try {
      payload = event.body ? JSON.parse(event.body) : {};
    } catch {
      return httpResponse(failure('INVALID_INPUT', '请求格式不正确'), 400);
    }
  }

  const token = headers['x-admin-token'] || payload.adminToken;
  if (!tokenMatches(token)) {
    const result = failure('FORBIDDEN', '管理员身份校验失败');
    return isHttp ? httpResponse(result, 401) : result;
  }

  try {
    if (payload.action === 'listVerifications') {
      const result = await callRpc('list_lawyer_verifications', {
        p_status: payload.status || 'pending',
      });
      if (!result || !result.ok) {
        const failed = failure(result && result.errorCode ? result.errorCode : 'INTERNAL_ERROR', '认证列表读取失败');
        return isHttp ? httpResponse(failed, 500) : failed;
      }
      const ok = { ok: true, data: result.items || [] };
      return isHttp ? httpResponse(ok) : ok;
    }

    if (payload.action === 'review') {
      if (!payload.lawyerId || !['approve', 'reject'].includes(payload.decision)) {
        const failed = failure('INVALID_INPUT', '审核参数不完整');
        return isHttp ? httpResponse(failed, 400) : failed;
      }
      const result = await callRpc('review_lawyer_verification', {
        p_lawyer_id: payload.lawyerId,
        p_decision: payload.decision,
        p_reason: typeof payload.reason === 'string' ? payload.reason.slice(0, 500) : null,
      });
      if (!result || !result.ok) {
        const failed = failure(result && result.errorCode ? result.errorCode : 'INTERNAL_ERROR', '审核失败');
        return isHttp ? httpResponse(failed, 500) : failed;
      }
      const ok = { ok: true, data: result };
      return isHttp ? httpResponse(ok) : ok;
    }

    if (payload.action === 'getAiSettings') {
      const result = await callRpc('get_ai_settings_masked', {});
      const ok = { ok: true, data: result || {} };
      return isHttp ? httpResponse(ok) : ok;
    }

    if (payload.action === 'saveAiSettings') {
      const result = await callRpc('save_ai_settings_admin', {
        p_enabled: Boolean(payload.enabled),
        p_base_url: payload.baseUrl || '',
        p_model: payload.model || '',
        p_api_key: payload.apiKey || '',
        p_timeout_ms: Number(payload.timeoutMs || 15000),
        p_follow_up_prompt: payload.followUpPrompt || '',
        p_summary_prompt: payload.summaryPrompt || '',
      });
      const ok = { ok: true, data: result || {} };
      return isHttp ? httpResponse(ok) : ok;
    }

    if (payload.action === 'listLeads') {
      const result = await callRpc('list_admin_leads', {});
      const ok = { ok: true, data: result || [] };
      return isHttp ? httpResponse(ok) : ok;
    }
    const failed = failure('INVALID_INPUT', '不支持的管理员操作');
    return isHttp ? httpResponse(failed, 400) : failed;
  } catch (error) {
    console.error('[admin] request failed', error && error.name ? error.name : 'unknown');
    const failed = failure('INTERNAL_ERROR', '管理员服务暂不可用');
    return isHttp ? httpResponse(failed, 500) : failed;
  }
};