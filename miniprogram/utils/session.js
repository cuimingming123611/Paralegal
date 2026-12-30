const { request } = require('./request');

function loginCode() {
  return new Promise((resolve, reject) => {
    wx.login({
      success: (res) => (res.code ? resolve(res.code) : reject(new Error('没有拿到登录 code'))),
      fail: reject,
    });
  });
}

function hasLogin() {
  return !!wx.getStorageSync('mp_token');
}

async function ensureLogin() {
  if (hasLogin()) return;
  const code = await loginCode();
  const res = await request({ url: '/mp/auth/login', method: 'POST', data: { code }, auth: false });
  wx.setStorageSync('mp_token', res.token);
  wx.setStorageSync('me_lawyer', res.lawyer || null);
}

function privacyAuthorize() {
  return new Promise((resolve, reject) => {
    if (typeof wx.getPrivacySetting !== 'function' || typeof wx.requirePrivacyAuthorize !== 'function') {
      resolve();
      return;
    }
    wx.getPrivacySetting({
      success(res) {
        if (!res.needAuthorization) {
          resolve();
          return;
        }
        wx.requirePrivacyAuthorize({
          success: () => resolve(),
          fail: () => reject(new Error('未授权')),
        });
      },
      fail: () => resolve(),
    });
  });
}

async function authorize() {
  await privacyAuthorize();
  await ensureLogin();
}

/** 名片主人的 id 是 cuid。纯数字是微信场景值（如分享卡片的 1007），不能当成名片编号。 */
function parseLawyerId(raw) {
  const id = raw == null ? '' : String(raw).trim();
  return /^c[a-z0-9]{16,}$/i.test(id) ? id : '';
}

function viewLawyerId() {
  const app = getApp() || {};
  const global = app.globalData || {};
  const fromApp = parseLawyerId(global.lawyerId);
  const fromStore = parseLawyerId(wx.getStorageSync('view_lawyer_id'));
  const id = fromApp || fromStore;
  if (app.globalData) app.globalData.lawyerId = id;
  return id;
}

function setViewLawyer(id) {
  const next = parseLawyerId(id);
  if (!next) return;
  const app = getApp() || {};
  if (!app.globalData) app.globalData = {};
  app.globalData.lawyerId = next;
  wx.setStorageSync('view_lawyer_id', next);
}

function intake() {
  const app = getApp() || {};
  if (!app.globalData) app.globalData = {};
  if (!app.globalData.intake) {
    app.globalData.intake = { formAnswers: [], description: '', followupQA: [] };
  }
  return app.globalData.intake;
}

function fmtTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getMonth() + 1}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

function photoSrc(url) {
  if (!url) return '';
  if (/^https?:\/\//.test(url) || url.startsWith('data:')) return url;
  const { API_BASE } = require('../config');
  return API_BASE + url;
}

module.exports = { ensureLogin, hasLogin, authorize, parseLawyerId, viewLawyerId, setViewLawyer, intake, fmtTime, photoSrc };
