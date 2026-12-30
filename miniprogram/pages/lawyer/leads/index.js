const { request } = require('../../../utils/request');
const { ensureLogin, fmtTime } = require('../../../utils/session');

const { withShare } = require('../../../utils/share');
Page(withShare({
  data: { status: '', items: [], counts: {} },
  onLoad(q) {
    this.setData({ status: q.status || '' });
  },
  onShow() {
    this.load();
  },
  async load() {
    await ensureLogin();
    const res = await request({ url: '/mp/lawyer/leads' + (this.data.status ? '?status=' + this.data.status : '') });
    this.setData({
      counts: res.counts,
      items: res.items.map((l) => ({ ...l, time: fmtTime(l.submittedAt) })),
    });
  },
  setStatus(e) {
    this.setData({ status: e.currentTarget.dataset.status });
    this.load();
  },
  open(e) {
    wx.navigateTo({ url: '/pages/lawyer/lead/index?id=' + e.currentTarget.dataset.id });
  },
}));
