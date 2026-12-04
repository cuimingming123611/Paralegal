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
      const result = await callRpc('list_admin_leads_filtered', { p_status: payload.status || null, p_case_type: payload.caseType || null, p_lawyer_name: payload.lawyerName || null, p_limit: 100 });
      const ok = { ok: true, data: result || [] };
      return isHttp ? httpResponse(ok) : ok;
    }
    if (payload.action === 'getLead') {
      const result = await callRpc('get_admin_lead', { p_lead_id: payload.leadId || '' });
      const ok = { ok: true, data: result || null };
      return isHttp ? httpResponse(ok) : ok;
    }
    if (payload.action === 'testAiPrompt') {
      const settings = await callRpc('get_ai_runtime_settings', {});
      if (!settings || !settings.enabled || !settings.apiKey || !settings.baseUrl || !settings.model) { const failed = failure('CONFIGURATION_ERROR', 'AI 尚未完成配置'); return isHttp ? httpResponse(failed, 400) : failed; }
      const prompt = typeof payload.prompt === 'string' ? payload.prompt.slice(0, 6000) : '';
      const sample = typeof payload.sample === 'string' ? payload.sample.slice(0, 3000) : '';
      if (!prompt) { const failed = failure('INVALID_INPUT', '请输入测试提示词'); return isHttp ? httpResponse(failed, 400) : failed; }
      const response = await fetch(`${settings.baseUrl.replace(/\/$/, '')}/chat/completions`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${settings.apiKey}` }, body: JSON.stringify({ model: settings.model, messages: [{ role: 'system', content: prompt }, { role: 'user', content: sample || '姓名：王女士；案型：婚姻家事；问题：婚后房产分割。' }], temperature: 0.2 }), signal: AbortSignal.timeout(Number(settings.timeoutMs || 15000)) });
      if (!response.ok) { const failed = failure('INTERNAL_ERROR', 'AI 测试调用失败'); return isHttp ? httpResponse(failed, 500) : failed; }
      const body = await response.json(); const content = body && body.choices && body.choices[0] && body.choices[0].message && body.choices[0].message.content;
      const totalTokens = body && body.usage ? body.usage.total_tokens : null;
      await callRpc('log_ai_run', { p_action: 'prompt_test', p_status: 'success', p_model: settings.model, p_latency_ms: 0, p_total_tokens: totalTokens });
      const ok = { ok: true, data: { content: content || '', totalTokens } };
      return isHttp ? httpResponse(ok) : ok;
    }
    if (payload.action === 'listAiRuns') {
      const result = await callRpc('list_ai_runs', { p_limit: 50 });
      const ok = { ok: true, data: result || [] };
      return isHttp ? httpResponse(ok) : ok;
    }
    if (payload.action === 'updateLeadStatus') {
      const result = await callRpc('update_admin_lead_status', { p_lead_id: payload.leadId || '', p_status: payload.status || '' });
      if (!result || !result.ok) { const failed = failure(result && result.errorCode ? result.errorCode : 'INTERNAL_ERROR', '线索状态更新失败'); return isHttp ? httpResponse(failed, 400) : failed; }
      const ok = { ok: true, data: result };
      return isHttp ? httpResponse(ok) : ok;
    }    if (payload.action === 'listLawyers') {
      const result = await callRpc('list_admin_lawyers', {});
      const ok = { ok: true, data: result || [] };
      return isHttp ? httpResponse(ok) : ok;
    }
    if (payload.action === 'setLawyerAccountStatus') {
      const result = await callRpc('set_admin_lawyer_account_status', { p_lawyer_id: payload.lawyerId || '', p_status: payload.status || '' });
      if (!result || !result.ok) { const failed = failure('INVALID_INPUT', '账号状态更新失败'); return isHttp ? httpResponse(failed, 400) : failed; }
      return isHttp ? httpResponse({ ok: true, data: result }) : { ok: true, data: result };
    }
    if (payload.action === 'setLawyerProfileStatus') {
      const result = await callRpc('set_admin_lawyer_profile_status', { p_lawyer_id: payload.lawyerId || '', p_status: payload.status || '' });
      if (!result || !result.ok) { const failed = failure('INVALID_INPUT', '主页状态更新失败'); return isHttp ? httpResponse(failed, 400) : failed; }
      return isHttp ? httpResponse({ ok: true, data: result }) : { ok: true, data: result };
    }
    if (payload.action === 'resetAiPrompts') {
      const result = await callRpc('reset_ai_prompts_admin', {});
      return isHttp ? httpResponse({ ok: true, data: result || {} }) : { ok: true, data: result || {} };
    }    const failed = failure('INVALID_INPUT', '不支持的管理员操作');
    return isHttp ? httpResponse(failed, 400) : failed;
  } catch (error) {
    console.error('[admin] request failed', error && error.name ? error.name : 'unknown');
    const failed = failure('INTERNAL_ERROR', '管理员服务暂不可用');
    return isHttp ? httpResponse(failed, 500) : failed;
  }
};