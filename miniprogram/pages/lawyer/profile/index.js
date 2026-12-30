const { request } = require('../../../utils/request');
const { ensureLogin, photoSrc } = require('../../../utils/session');
const { withShare } = require('../../../utils/share');

Page(withShare({
  data: { ready: false, error: '', form: null, photo: '', initial: '' },
  onShow() {
    this.load();
  },
  async load() {
    this.setData({ error: '' });
    try {
      await ensureLogin();
      const me = await request({ url: '/mp/lawyer/me', toast: false });
      const lawyer = me && me.lawyer;
      wx.setNavigationBarTitle({ title: '我的' });
      this.setData({
        ready: true,
        form: lawyer,
        photo: lawyer ? photoSrc(lawyer.photoUrl) : '',
        initial: lawyer && lawyer.name ? lawyer.name.slice(0, 1) : '我',
        error: '',
      });
    } catch (e) {
      this.setData({ error: e.message || '加载失败', ready: true });
    }
  },
  openEdit() {
    wx.navigateTo({ url: '/pages/lawyer/edit/index' });
  },
  card() {
    wx.navigateTo({ url: '/pages/lawyer/card/index' });
  },
  poster() {
    wx.navigateTo({ url: '/pages/lawyer/poster/index' });
  },
}));
