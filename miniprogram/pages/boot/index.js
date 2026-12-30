const { request } = require('../../utils/request');
const { hasLogin, authorize } = require('../../utils/session');
const { withShare, isSinglePage } = require('../../utils/share');

Page(withShare({
  data: { ready: false, authorized: false, error: '', singlePage: false },
  onLoad() {
    if (isSinglePage()) {
      this.setData({ ready: true, authorized: false, singlePage: true });
      return;
    }
    this.enter();
  },
  async enter() {
    this.setData({ error: '' });
    if (!hasLogin()) {
      this.setData({ ready: true, authorized: false });
      return;
    }
    this.setData({ authorized: true });
    await this.routeLawyer();
  },
  async routeLawyer() {
    try {
      const res = await request({ url: '/mp/lawyer/me', toast: false });
      const lawyer = res && res.lawyer;
      wx.setStorageSync('me_lawyer', lawyer ? { id: lawyer.id, status: lawyer.status } : null);
      if (lawyer && lawyer.status !== 'disabled') {
        wx.redirectTo({ url: '/pages/lawyer/home/index' });
        return true;
      }
    } catch (e) {
      this.setData({ error: e.message || '无法确认身份', ready: true });
      return true;
    }
    this.setData({ ready: true });
    return false;
  },
  singlePageTip() {
    wx.showToast({ title: '请点击底部「前往小程序」继续', icon: 'none', duration: 2500 });
  },
  async makeCard() {
    if (this.data.singlePage) {
      this.singlePageTip();
      return;
    }
    if (!this.data.authorized) {
      try {
        await authorize();
        this.setData({ authorized: true });
      } catch (e) {
        wx.showToast({ title: '请先完成授权', icon: 'none' });
        return;
      }
      await this.routeLawyer();
      return;
    }
    wx.navigateTo({ url: '/pages/lawyer/edit/index' });
  },
}, { singlePage: true }));
