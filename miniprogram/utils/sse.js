const { API_BASE } = require('../config');

function decode(data, decoder) {
  const bytes = data instanceof ArrayBuffer ? new Uint8Array(data) : new Uint8Array(data);
  if (decoder) return decoder.decode(bytes, { stream: true });
  let text = '';
  for (let i = 0; i < bytes.length; i++) text += String.fromCharCode(bytes[i]);
  try {
    return decodeURIComponent(escape(text));
  } catch (e) {
    return text;
  }
}

/** POST 并读取 SSE。返回的 task 可 abort。 */
function postSse(path, data, handlers) {
  if (!API_BASE) {
    if (handlers.onError) handlers.onError('请先在 config.js 填写已备案的正式域名');
    return null;
  }
  const decoder = typeof TextDecoder === 'function' ? new TextDecoder('utf-8') : null;
  let buf = '';
  let failed = false;
  const task = wx.request({
    url: API_BASE + path,
    method: 'POST',
    enableChunked: true,
    timeout: 120000,
    data,
    header: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + (wx.getStorageSync('mp_token') || ''),
    },
    success(res) {
      if (res.statusCode && res.statusCode >= 400) {
        failed = true;
        handlers.onError(messageOf(res.data, res.statusCode));
        return;
      }
      consume(true);
    },
    fail(err) {
      if (handlers.ignoreFail) return;
      handlers.onError((err && err.errMsg) || '网络异常');
    },
  });
  if (task && task.onChunkReceived) {
    task.onChunkReceived((res) => {
      buf += decode(res.data, decoder);
      consume(false);
    });
  }
  function consume() {
    if (failed) return;
    let idx;
    while ((idx = buf.indexOf('\n\n')) >= 0) {
      const block = buf.slice(0, idx);
      buf = buf.slice(idx + 2);
      const event = /(?:^|\n)event: (.*)/.exec(block);
      const payload = /(?:^|\n)data: (.*)/.exec(block);
      if (!event || !payload) continue;
      let parsed = {};
      try {
        parsed = JSON.parse(payload[1]);
      } catch (e) {
        continue;
      }
      if (event[1] === 'delta' && handlers.onDelta) handlers.onDelta(parsed.text || '');
      if (event[1] === 'done' && handlers.onDone) handlers.onDone(parsed);
      if (event[1] === 'error' && handlers.onError) handlers.onError(parsed.message || '整理服务暂时不可用');
    }
  }
  return task;
}

function messageOf(data, status) {
  const raw = data && data.message;
  if (Array.isArray(raw)) return raw[0];
  if (typeof raw === 'string') return raw;
  return `请求失败（${status}）`;
}

module.exports = { postSse };
