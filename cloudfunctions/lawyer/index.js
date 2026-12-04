const crypto = require('crypto');
const cloud = require('wx-server-sdk');
const tcb = require('@cloudbase/node-sdk');
const {
  getPublishEligibility,
  normalizeProfileInput,
  normalizeVerificationInput,
} = require('./profile');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

let database = null;

function failure(code, message, requestId) {
  return { ok: false, error: { code, message, requestId } };
}

function requestIdOf(context) {
  return (
    (context && (context.request_id || context.requestId || context.requestID)) ||
    crypto.randomUUID()
  );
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

function unwrapRpcResult(data, functionName) {
  const row = Array.isArray(data) ? data[0] : data;
  if (row && typeof row === 'object' && Object.prototype.hasOwnProperty.call(row, functionName)) {
    return row[functionName];
  }
  return row;
}

async function callRpc(functionName, args) {
  const db = getDatabase();
  if (!db) {
    return { errorCode: 'CONFIGURATION_ERROR' };
  }

  const { data, error } = await db.rpc(functionName, args);
  if (error) {
    return { errorCode: 'INTERNAL_ERROR', internalError: error };
  }
  return unwrapRpcResult(data, functionName);
}

function mapDatabaseResult(result, requestId) {
  if (!result || result.ok) {
    return null;
  }

  switch (result.errorCode) {
    case 'UNAUTHENTICATED':
      return failure('UNAUTHENTICATED', '无法获取当前微信身份', requestId);
    case 'ACCOUNT_DISABLED':
      return failure('ACCOUNT_DISABLED', '账号已停用，无法继续操作', requestId);
    case 'PROFILE_INCOMPLETE':
      return failure('PROFILE_INCOMPLETE', '律师资料尚未填写完整', requestId);
    case 'PROFILE_NOT_FOUND':
      return failure('PROFILE_INCOMPLETE', '请先保存律师资料', requestId);
    case 'CONFIGURATION_ERROR':
      return failure('CONFIGURATION_ERROR', '律师服务尚未完成配置', requestId);
    default:
      return failure('INTERNAL_ERROR', '律师服务暂不可用', requestId);
  }
}

exports.main = async (event, context) => {
  const requestId = requestIdOf(context);
  const { OPENID } = cloud.getWXContext();
  const action = event && event.action;

  if (!OPENID) {
    return failure('UNAUTHENTICATED', '无法获取当前微信身份', requestId);
  }

  try {
    if (action === 'getProfile') {
      const result = await callRpc('get_lawyer_profile', { p_openid: OPENID });
      const mapped = mapDatabaseResult(result, requestId);
      return mapped || { ok: true, data: result.profile || null };
    }

    if (action === 'saveProfile') {
      const profile = normalizeProfileInput(event.profile);
      const result = await callRpc('save_lawyer_profile', {
        p_openid: OPENID,
        p_display_name: profile.displayName,
        p_firm_name: profile.firmName,
        p_city: profile.city,
        p_practice_areas: profile.practiceAreas,
        p_bio: profile.bio,
        p_contact_phone: profile.contactPhone,
        p_enabled_case_types: profile.enabledCaseTypes,
      });
      const mapped = mapDatabaseResult(result, requestId);
      return mapped || { ok: true, data: result.profile };
    }

    if (action === 'publishProfile') {
      const eligibility = getPublishEligibility(event.profile);
      if (!eligibility.canPublish) {
        return failure(
          'PROFILE_INCOMPLETE',
          `请先完善必填资料：${eligibility.missingFields.join(', ')}`,
          requestId,
        );
      }

      const saveResult = await callRpc('save_lawyer_profile', {
        p_openid: OPENID,
        p_display_name: eligibility.displayName,
        p_firm_name: eligibility.firmName,
        p_city: eligibility.city,
        p_practice_areas: eligibility.practiceAreas,
        p_bio: eligibility.bio,
        p_contact_phone: eligibility.contactPhone,
        p_enabled_case_types: eligibility.enabledCaseTypes,
      });
      const saveMapped = mapDatabaseResult(saveResult, requestId);
      if (saveMapped) {
        return saveMapped;
      }

      const result = await callRpc('publish_lawyer_profile', { p_openid: OPENID });
      const mapped = mapDatabaseResult(result, requestId);
      return mapped || { ok: true, data: result };
    }

    if (action === 'submitVerification') {
      const verification = normalizeVerificationInput(event.verification);
      if (!verification.lawyerLicenseNo) {
        return failure('INVALID_INPUT', '请输入律师执业证号', requestId);
      }

      const result = await callRpc('submit_lawyer_verification', {
        p_openid: OPENID,
        p_license_no: verification.lawyerLicenseNo,
      });
      const mapped = mapDatabaseResult(result, requestId);
      return mapped || { ok: true, data: result };
    }
    if (action === 'updateAvatar') {
      const avatarUrl = typeof event.avatarUrl === 'string' ? event.avatarUrl.trim().slice(0, 500) : '';
      const result = await callRpc('update_lawyer_avatar', {
        p_openid: OPENID,
        p_avatar_url: avatarUrl,
      });
      const mapped = mapDatabaseResult(result, requestId);
      return mapped || { ok: true, data: { avatarUrl: result.avatarUrl || null } };
    }
    return failure('INVALID_INPUT', '不支持的律师操作', requestId);
  } catch (error) {
    console.error('[lawyer] request failed', error && error.name ? error.name : 'unknown');
    return failure('INTERNAL_ERROR', '律师服务暂不可用', requestId);
  }
};