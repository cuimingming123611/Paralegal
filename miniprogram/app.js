const { parseLawyerId } = require('./utils/session');

App({
  globalData: {
    lawyerId: '',
    intake: null,
  },
  onLaunch(options) {
    const query = (options && options.query) || {};
    const scene = query.scene ? decodeURIComponent(query.scene) : '';
    const lawyerId = parseLawyerId(query.lawyerId) || parseLawyerId(scene);
    if (lawyerId) {
      this.globalData.lawyerId = lawyerId;
      wx.setStorageSync('view_lawyer_id', lawyerId);
    }
  },
});
