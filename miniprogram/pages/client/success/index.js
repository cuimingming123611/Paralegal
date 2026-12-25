const { withShare } = require('../../../utils/share');
Page(withShare({
  data: { no: '' },
  onLoad(q) {
    this.setData({ no: q.no || '' });
  },
  records() {
    wx.redirectTo({ url: '/pages/client/records/index' });
  },
  home() {
    wx.redirectTo({ url: '/pages/client/home/index' });
  },
}));