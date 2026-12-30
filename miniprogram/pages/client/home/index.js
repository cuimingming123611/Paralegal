const { request } = require('../../../utils/request');
const { hasLogin, authorize, parseLawyerId, viewLawyerId, setViewLawyer, photoSrc } = require('../../../utils/session');
const { startCase } = require('../../../utils/consult');
const { withShare, isSinglePage } = require('../../../utils/share');

Page(withShare({
  data: { lawyer: null, photo: '', initial: '', error: '', authorized: false, singlePage: false },
  onLoad(options) {
    const scene = options.scene ? decodeURIComponent(options.scene) : '';
    const lawyerId = parseLawyerId(options.lawyerId) || parseLawyerId(scene);
    this.lawyerId = lawyerId;
    if (lawyerId) setViewLawyer(lawyerId);
    this.setData({ singlePage: isSinglePage() });
    this.guideTimeline = options.guide === 'timeline';
  },
  onShow() {
    this.load();
    if (this.guideTimeline) {
      this.guideTimeline = false;
      wx.showModal({
        title: '分享到朋友圈',
        content: '点击右上角「···」，选择「分享到朋友圈」，好友打开后就是当前律师的个人主页。',
        showCancel: false,
      });
    }
  },
  async load() {
    const id = this.lawyerId || viewLawyerId();
    if (!id) {
      if (this.data.singlePage) {
        this.setData({ singlePageBlocked: true, singlePageLawyerId: '' });
        return;
      }
      wx.redirectTo({ url: '/pages/boot/index' });
      return;
    }
    this.setData({ authorized: hasLogin() });
    try {
      const lawyer = await request({ url: '/mp/catalog/lawyers/' + id, auth: false, toast: false });
      const app = getApp();
      if (app && app.globalData) app.globalData.lawyer = lawyer;
      this.setData({ lawyer, photo: photoSrc(lawyer.photoUrl), initial: (lawyer.name || '名').slice(0, 1), error: '' });
    } catch (e) {
      this.setData({ error: e.message || '主页加载失败', lawyer: null });
    }
  },
  singlePageTip() {
    wx.showToast({ title: '请点击底部「前往小程序」继续', icon: 'none', duration: 2500 });
  },
  async ensureAuthorized() {
    if (this.data.singlePage) {
      this.singlePageTip();
      return false;
    }
    if (this.data.authorized) return true;
    try {
      await authorize();
      this.setData({ authorized: true });
      return true;
    } catch (e) {
      wx.showToast({ title: '请先完成授权', icon: 'none' });
      return false;
    }
  },
  async goAuthorize() {
    await this.ensureAuthorized();
  },
  makeCard() {
    if (this.data.singlePage) {
      this.singlePageTip();
      return;
    }
    wx.navigateTo({ url: '/pages/lawyer/edit/index' });
  },
  async call() {
    if (this.data.singlePage) {
      this.singlePageTip();
      return;
    }
    if (!(await this.ensureAuthorized())) return;
    const phone = this.data.lawyer && this.data.lawyer.phone;
    if (phone) wx.makePhoneCall({ phoneNumber: phone });
  },
  async consult() {
    if (!(await this.ensureAuthorized())) return;
    const types = (this.data.lawyer && this.data.lawyer.caseTypes) || [];
    if (!types.length) {
      wx.showToast({ title: '暂无可咨询的类型', icon: 'none' });
      return;
    }
    wx.navigateTo({ url: '/pages/client/case/index' });
  },
  async pickCase(e) {
    if (!(await this.ensureAuthorized())) return;
    const id = e.currentTarget.dataset.id;
    const ct = this.data.lawyer.caseTypes.find((c) => c.id === id);
    if (!ct) return;
    startCase(ct);
  },
  async goLawyer() {
    if (!(await this.ensureAuthorized())) return;
    const me = wx.getStorageSync('me_lawyer');
    wx.navigateTo({ url: me && me.status !== 'disabled' ? '/pages/lawyer/home/index' : '/pages/lawyer/profile/index' });
  },
}, { singlePage: true }));
