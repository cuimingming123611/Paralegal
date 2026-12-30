const { request } = require('./request');

const MAX_MS = 60000;
const ERRORS = {
  4002: '语音密钥无效',
  4003: '请先开通语音识别',
  4004: '语音额度已用完',
  4005: '语音识别暂不可用',
  4008: '没有录到声音',
};

let session = null;
let recorder = null;
let recorderBound = false;

function appendSpeech(base, extra) {
  const left = base || '';
  const right = (extra || '').replace(/\s+/g, ' ').trim();
  if (!right) return left;
  if (!left) return right;
  return left + right;
}

function emit(current) {
  if (!current || current.done) return;
  current.handlers.onPartial(current.committed + current.partial);
}

function phase(current, name) {
  if (!current || current.done) return;
  current.handlers.onPhase(name);
}

function arm(current, ms) {
  clearTimeout(current.timer);
  current.timer = setTimeout(() => finish(current), ms);
}

function finish(current) {
  if (!current || current.done) return;
  current.done = true;
  if (session === current) session = null;
  clearTimeout(current.timer);
  current.handlers.onPhase('');
  current.handlers.onFinal(current.committed + current.partial);
  closeTask(current);
}

function fail(current, message) {
  if (!current || current.done) {
    toast(message);
    return;
  }
  const text = current.committed + current.partial;
  current.done = true;
  if (session === current) session = null;
  clearTimeout(current.timer);
  current.handlers.onPhase('');
  if (text) current.handlers.onFinal(text);
  current.handlers.onError(message);
  closeTask(current);
  toast(message);
}

function toast(message) {
  wx.showToast({ title: String(message || '语音识别失败').slice(0, 14), icon: 'none' });
}

function friendly(res) {
  const code = res && (res.code || res.errCode);
  return ERRORS[code] || '语音识别失败';
}

function socketMessage(err) {
  const msg = (err && (err.errMsg || err.message)) || '';
  if (/domain|合法域名|not in/i.test(msg)) return '请配置语音域名';
  return '语音识别失败';
}

function recorderManager() {
  if (!recorder) recorder = wx.getRecorderManager();
  if (!recorderBound) {
    recorderBound = true;
    recorder.onFrameRecorded((res) => {
      if (!session || session.done || !res.frameBuffer) return;
      sendBinary(session, res.frameBuffer);
    });
    recorder.onStop(() => {
      if (!session || session.done) return;
      sendEnd(session);
    });
    recorder.onError(() => {
      if (!session || session.done) return;
      fail(session, '无法使用麦克风');
    });
  }
  return recorder;
}

function sendBinary(current, buffer) {
  if (!current.socketOpen || !current.task) {
    current.frames.push(buffer);
    return;
  }
  current.task.send({ data: buffer });
}

function flush(current) {
  const frames = current.frames.splice(0);
  frames.forEach((frame) => current.task.send({ data: frame }));
}

function sendEnd(current) {
  if (!current.task || current.ended) return;
  if (!current.socketOpen) {
    current.endPending = true;
    return;
  }
  current.ended = true;
  current.task.send({ data: JSON.stringify({ type: 'end' }) });
  arm(current, 8000);
}

function closeTask(current) {
  const task = current && current.task;
  current.task = null;
  if (!task) return;
  try {
    task.close({});
  } catch (e) {
    /* 连接已经结束 */
  }
}

function applyResult(current, data) {
  const result = data && data.result;
  const text = result && result.voice_text_str;
  if (!text) return;
  if (result.slice_type === 2) {
    current.committed += text;
    current.partial = '';
  } else {
    current.partial = text;
  }
  emit(current);
}

function openSocket(current, url) {
  const task = wx.connectSocket({ url });
  current.task = task;
  task.onOpen(() => {
    if (session !== current || current.done) {
      closeTask(current);
      return;
    }
    current.socketOpen = true;
    flush(current);
    if (current.released || current.endPending) sendEnd(current);
  });
  task.onMessage((res) => {
    if (session !== current || current.done) return;
    let data = null;
    try {
      data = JSON.parse(res.data);
    } catch (e) {
      return;
    }
    if (data.code && data.code !== 0) {
      fail(current, friendly(data));
      closeTask(current);
      return;
    }
    applyResult(current, data);
    if (data.final === 1) {
      finish(current);
      closeTask(current);
    }
  });
  task.onError((err) => {
    if (session !== current || current.done) return;
    fail(current, socketMessage(err));
    closeTask(current);
  });
  task.onClose(() => {
    if (session === current && !current.done) finish(current);
  });
}

function loadSocket() {
  return request({ url: '/mp/asr/socket', method: 'POST', data: {}, toast: false }).then((data) => {
    if (!data || !data.url) throw new Error('语音识别暂时不可用');
    return data.url;
  });
}

function authorize() {
  return new Promise((resolve, reject) => {
    wx.getSetting({
      success(res) {
        const granted = res.authSetting['scope.record'];
        if (granted) {
          resolve();
          return;
        }
        if (granted === false) {
          wx.showModal({
            title: '需要麦克风',
            content: '请允许使用麦克风，才能把语音转成文字。',
            confirmText: '去设置',
            success(modal) {
              if (modal.confirm) wx.openSetting();
            },
          });
          const denied = new Error('请允许使用麦克风');
          denied.silent = true;
          reject(denied);
          return;
        }
        wx.authorize({
          scope: 'scope.record',
          success: () => resolve(),
          fail: () => reject(new Error('请允许使用麦克风')),
        });
      },
      fail: () => reject(new Error('无法使用麦克风')),
    });
  });
}

function hold(handlers) {
  if (session) return;
  const current = {
    committed: '',
    partial: '',
    started: false,
    released: false,
    done: false,
    socketOpen: false,
    ended: false,
    endPending: false,
    frames: [],
    task: null,
    timer: null,
    handlers: {
      onPartial: handlers.onPartial || function () {},
      onFinal: handlers.onFinal || function () {},
      onError: handlers.onError || function () {},
      onPhase: handlers.onPhase || function () {},
    },
  };
  session = current;
  phase(current, 'recording');
  authorize()
    .then(() => loadSocket())
    .then((url) => {
      if (session !== current || current.done) return;
      if (current.released) {
        finish(current);
        return;
      }
      current.started = true;
      openSocket(current, url);
      recorderManager().start({
        duration: MAX_MS,
        sampleRate: 16000,
        numberOfChannels: 1,
        encodeBitRate: 48000,
        format: 'pcm',
        frameSize: 1,
      });
      wx.vibrateShort({ type: 'light' });
    })
    .catch((err) => {
      if (session !== current || current.done) return;
      if (err && err.silent) {
        current.done = true;
        session = null;
        current.handlers.onPhase('');
        current.handlers.onError(err.message || '');
        return;
      }
      fail(current, (err && err.message) || '语音识别暂时不可用');
    });
}

function release() {
  const current = session;
  if (!current || current.done || current.released) return;
  current.released = true;
  phase(current, 'recognizing');
  if (!current.started) return;
  try {
    recorderManager().stop();
  } catch (e) {
    sendEnd(current);
  }
  arm(current, 8000);
}

function cancel() {
  const current = session;
  if (current) {
    current.done = true;
    clearTimeout(current.timer);
  }
  session = null;
  if (current && current.started && recorder) {
    try {
      recorder.stop();
    } catch (e) {
      /* 页面离开时结束录音即可 */
    }
  }
  if (current) closeTask(current);
}

module.exports = { hold, release, cancel, appendSpeech };
