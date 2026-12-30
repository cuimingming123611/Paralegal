const { request } = require('../../../utils/request');
const { ensureLogin, fmtTime } = require('../../../utils/session');

const { withShare } = require('../../../utils/share');
Page(withShare({
  data: { home: null, hello: '你好' },
  onShow() {
    this.load();
  },
  async load() {
    try {
      await ensureLogin();
      const home = await request({ url: '/mp/lawyer/home', toast: false });
      wx.setStorageSync('me_lawyer', { id: home.lawyer.id, name: home.lawyer.name, status: home.lawyer.status });
      const hour = new Date().getHours();
      const hello = hour < 12 ? '早上好' : hour < 18 ? '下午好' : '晚上好';
      home.recent = (home.recent || []).map((l) => ({ ...l, time: fmtTime(l.submittedAt) }));
      this.setData({ home, hello });
    } catch (e) {
      wx.redirectTo({ url: '/pages/lawyer/profile/index' });
    }
  },
  leads(e) {
    const status = e.currentTarget.dataset.status || '';
    wx.redirectTo({ url: '/pages/lawyer/leads/index?status=' + status });
  },
  open(e) {
    wx.navigateTo({ url: '/pages/lawyer/lead/index?id=' + e.currentTarget.dataset.id });
  },
  card() {
    wx.navigateTo({ url: '/pages/lawyer/card/index' });
  },
  poster() {
    wx.navigateTo({ url: '/pages/lawyer/poster/index' });
  },
}));
