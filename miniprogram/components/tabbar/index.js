const { hasLogin, authorize } = require('../../utils/session');

const URLS = {
  info: '/pages/client/home/index',
  records: '/pages/client/records/index',
  home: '/pages/lawyer/home/index',
  leads: '/pages/lawyer/leads/index',
  mine: '/pages/lawyer/profile/index',
};

Component({
  properties: {
    role: { type: String, value: 'client' },
    active: { type: String, value: '' },
  },
  methods: {
    async go(e) {
      const key = e.currentTarget.dataset.key;
      if (key === this.data.active) return;
      if (this.data.role === 'client' && !hasLogin()) {
        try {
          await authorize();
        } catch (err) {
          wx.showToast({ title: '请先完成授权', icon: 'none' });
          return;
        }
      }
      wx.redirectTo({ url: URLS[key] });
    },
  },
});
