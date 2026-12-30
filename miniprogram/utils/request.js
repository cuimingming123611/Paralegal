const { API_BASE } = require('../config');

function messageOf(data, status) {
  const raw = data && data.message;
  if (Array.isArray(raw)) return raw[0];
  return raw || (status ? `请求失败（${status}）` : '网络异常');
}

function request({ url, method, data, auth, toast, timeout }) {
  return new Promise((resolve, reject) => {
    if (!API_BASE) {
      const message = '请先在 config.js 填写已备案的正式域名';
      if (toast !== false) wx.showToast({ title: message, icon: 'none' });
      reject(new Error(message));
      return;
    }
    const token = wx.getStorageSync('mp_token');
    wx.request({
      url: API_BASE + url,
      method: method || 'GET',
      data,
      timeout: timeout || 30000,
      header: {
        'Content-Type': 'application/json',
        ...(auth === false || !token ? {} : { Authorization: 'Bearer ' + token }),
      },
      success(res) {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve(res.data);
          return;
        }
        if (res.statusCode === 401) wx.removeStorageSync('mp_token');
        const message = messageOf(res.data, res.statusCode);
        if (toast !== false) wx.showToast({ title: message, icon: 'none' });
        reject(new Error(message));
      },
      fail(err) {
        const message = '网络异常，请确认后端已启动';
        if (toast !== false) wx.showToast({ title: message, icon: 'none' });
        reject(err.errMsg ? new Error(message) : err);
      },
    });
  });
}

module.exports = { request, API_BASE };
