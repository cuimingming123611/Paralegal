const { request } = require('../../../utils/request');
const { photoSrc, setViewLawyer } = require('../../../utils/session');
const { withShare } = require('../../../utils/share');

function sharePath(lawyer) {
  return '/pages/client/home/index?lawyerId=' + lawyer.id;
}

Page(withShare({
  data: { lawyer: null, photo: '', initial: '', code: '', codeError: '', error: '' },
  onShow() {
    this.load();
  },
  async load() {
    let me;
    try {
      me = await request({ url: '/mp/lawyer/me', toast: false });
    } catch (e) {
      this.setData({ lawyer: null, error: e.message || '加载失败' });
      return;
    }
    const lawyer = me.lawyer;
    if (!lawyer) {
      wx.redirectTo({ url: '/pages/lawyer/profile/index' });
      return;
    }
    this.setData({ lawyer, photo: photoSrc(lawyer.photoUrl), initial: (lawyer.name || '律').slice(0, 1) });
    try {
      const code = await request({ url: '/mp/lawyer/wxacode', toast: false });
      this.setData({ code: code.image, codeError: '' });
    } catch (e) {
      this.setData({ code: '', codeError: e.message || '小程序码暂时无法生成' });
    }
  },
  preview() {
    const lawyer = this.data.lawyer;
    if (!lawyer) return;
    setViewLawyer(lawyer.id);
    wx.navigateTo({ url: sharePath(lawyer) });
  },
  shareTimeline() {
    const lawyer = this.data.lawyer;
    if (!lawyer) return;
    setViewLawyer(lawyer.id);
    wx.navigateTo({ url: sharePath(lawyer) + '&guide=timeline' });
  },
}));
