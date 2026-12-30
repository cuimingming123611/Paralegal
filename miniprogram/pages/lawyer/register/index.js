const { withShare } = require('../../../utils/share');
Page(withShare({
  onLoad() {
    wx.redirectTo({ url: '/pages/lawyer/profile/index' });
  },
}));
