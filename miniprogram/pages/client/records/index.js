const { request } = require('../../../utils/request');
const { ensureLogin, fmtTime } = require('../../../utils/session');

const { withShare } = require('../../../utils/share');
Page(withShare({
  data: { list: [] },
  onLoad(q) {
    this.justSubmitted = q.ok === '1';
  },
  onShow() {
    this.load();
    if (!this.justSubmitted) return;
    this.justSubmitted = false;
    setTimeout(() => wx.showToast({ title: '提交成功', icon: 'success', duration: 2000 }), 200);
  },
  async load() {
    await ensureLogin();
    const rows = await request({ url: '/mp/client/leads' });
    this.setData({ list: (rows || []).map((r) => ({ ...r, time: fmtTime(r.submittedAt) })) });
  },
  open(e) {
    wx.navigateTo({ url: '/pages/client/record/index?id=' + e.currentTarget.dataset.id });
  },
  home() {
    wx.redirectTo({ url: '/pages/client/home/index' });
  },
}));
