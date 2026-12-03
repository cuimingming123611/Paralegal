const crypto = require('crypto');
const cloud = require('wx-server-sdk');
const tcb = require('@cloudbase/node-sdk');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const ALLOWED_KINDS = new Set([
  'official_account',
  'video_channel',
  'douyin',
  'xiaohongshu',
  'moments',
  'wechat_group',
  'offline',
  'custom',
]);

let database = null;

function requestIdOf(context) {
  return (
    (context && (context.request_id || context.requestId || context.requestID)) ||
    crypto.randomUUID()
  );
}

function failure(code, message, requestId) {
  return { ok: false, error: { code, message, requestId } };
}

function getDatabase() {
  if (database) return database;
  const envId = process.env.PARALEGAL_CLOUDBASE_ENV_ID;
  const apiKey = process.env.PARALEGAL_CLOUDBASE_API_KEY;
  if (!envId || !apiKey) return null;
  database = tcb.init({ env: envId, accessKey: apiKey }).rdb();
  return database;
}

async function callRpc(functionName, args) {
  const db = getDatabase();
  if (!db) return { errorCode: 'CONFIGURATION_ERROR' };
  const { data, error } = await db.rpc(functionName, args);
  if (error) return { errorCode: 'INTERNAL_ERROR' };
  return Array.isArray(data) ? data[0] : data;
}

function mapFailure(result, requestId) {
  if (!result || result.ok) return null;
  const messages = {
    UNAUTHENTICATED: '无法获取当前微信身份',
    ACCOUNT_DISABLED: '账号已停用',
    PROFILE_NOT_FOUND: '请先完善律师资料',
    PROFILE_UNAVAILABLE: '主页尚未发布',
    ENTRY_UNAVAILABLE: '该入口已失效',
    INVALID_INPUT: '渠道信息不完整',
    CONFIGURATION_ERROR: '入口服务尚未完成配置',
  };
  return failure(result.errorCode, messages[result.errorCode] || '入口服务暂不可用', requestId);
}

exports.main = async (event, context) => {
  const requestId = requestIdOf(context);
  const { OPENID } = cloud.getWXContext();
  const action = event && event.action;

  if (!OPENID) {
    return failure('UNAUTHENTICATED', '无法获取当前微信身份', requestId);
  }

  try {
    if (action === 'createChannel') {
      const name = typeof event.name === 'string' ? event.name.trim().slice(0, 40) : '';
      const kind = ALLOWED_KINDS.has(event.kind) ? event.kind : 'custom';
      if (!name) return failure('INVALID_INPUT', '请输入渠道名称', requestId);
      const result = await callRpc('create_lawyer_channel', {
        p_openid: OPENID,
        p_name: name,
        p_kind: kind,
      });
      const mapped = mapFailure(result, requestId);
      return mapped || { ok: true, data: result };
    }

    if (action === 'listChannels') {
      const result = await callRpc('list_lawyer_channels', { p_openid: OPENID });
      const mapped = mapFailure(result, requestId);
      return mapped || { ok: true, data: result.channels || [] };
    }

    if (action === 'resolveEntry') {
      const entryCode = typeof event.entryCode === 'string' ? event.entryCode.trim() : '';
      if (!entryCode) return failure('INVALID_INPUT', '缺少入口短码', requestId);
      const result = await callRpc('resolve_entry', {
        p_openid: OPENID,
        p_entry_code: entryCode,
      });
      const mapped = mapFailure(result, requestId);
      return mapped || { ok: true, data: result };
    }

    if (action === 'trackEvent') {
      const entrySessionId = typeof event.entrySessionId === 'string' ? event.entrySessionId : '';
      const eventName = typeof event.eventName === 'string' ? event.eventName : '';
      const caseType = typeof event.caseType === 'string' ? event.caseType : null;
      if (!entrySessionId || !eventName) {
        return failure('INVALID_INPUT', '事件参数不完整', requestId);
      }
      const result = await callRpc('track_entry_event', {
        p_openid: OPENID,
        p_entry_session_id: entrySessionId,
        p_event_name: eventName,
        p_case_type: caseType,
      });
      const mapped = mapFailure(result, requestId);
      return mapped || { ok: true, data: { tracked: true } };
    }
    if (action === 'createQrCode') {
      const channelId = typeof event.channelId === 'string' ? event.channelId : '';
      if (!channelId) return failure('INVALID_INPUT', '缺少渠道 ID', requestId);

      const channelResult = await callRpc('get_lawyer_channel_for_qr', {
        p_openid: OPENID,
        p_channel_id: channelId,
      });
      const channelMapped = mapFailure(channelResult, requestId);
      if (channelMapped) return channelMapped;

      const scene = `e=${channelResult.entryCode}`;
      if (scene.length > 32) {
        return failure('INVALID_INPUT', '入口场景值超过微信限制', requestId);
      }

      try {
        const qr = await cloud.openapi.wxacode.getUnlimited({
          scene,
          page: 'pages/public/lawyer-home/index',
          checkPath: false,
          envVersion: 'trial',
          width: 430,
        });
        const fileContent = qr && qr.buffer ? qr.buffer : qr;
        const uploaded = await cloud.uploadFile({
          cloudPath: `channel-qrcodes/${channelId}.png`,
          fileContent,
        });
        const tempUrls = await cloud.getTempFileURL({ fileList: [uploaded.fileID] });
        const file = tempUrls.fileList && tempUrls.fileList[0];
        return {
          ok: true,
          data: {
            qrCodeAvailable: Boolean(file && file.tempFileURL),
            qrCodeUrl: (file && file.tempFileURL) || '',
          },
        };
      } catch (qrError) {
        const detail = qrError && (qrError.errCode || qrError.code || qrError.name);
        return failure('QR_UNAVAILABLE', `小程序码生成失败${detail ? `（${detail}）` : ''}`, requestId);
      }
    }
    return failure('INVALID_INPUT', '不支持的入口操作', requestId);
  } catch (error) {
    console.error('[entry] request failed', error && error.name ? error.name : 'unknown');
    return failure('INTERNAL_ERROR', '入口服务暂不可用', requestId);
  }
};