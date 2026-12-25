const { request } = require('../../../utils/request');
const { hasLogin, authorize, parseLawyerId, viewLawyerId, setViewLawyer, photoSrc } = require('../../../utils/session');
const { startCase } = require('../../../utils/consult');
const { withShare } = require('../../../utils/share');

Page(withShare({
  data: { lawyer: null, photo: '', initial: '', error: '', authorized: false },
  onLoad(options) {
    const scene = options.scene ? decodeURIComponent(options.scene) : '';
    const lawyerId = parseLawyerId(options.lawyerId) || parseLawyerId(scene);
    if (lawyerId) setViewLawyer(lawyerId);
  },
  onShow() {
    wx.showShareMenu({ menus: ['shareAppMessage'] });
    this.load();
  },
  async load() {
    const id = viewLawyerId();
    if (!id) {
      wx.redirectTo({ url: '/pages/boot/index' });
      return;
    }
    this.setData({ authorized: hasLogin() });
    try {
      const lawyer = await request({ url: '/mp/catalog/lawyers/' + id, auth: false, toast: false });
      getApp().globalData.lawyer = lawyer;
      this.setData({ lawyer, photo: photoSrc(lawyer.photoUrl), initial: (lawyer.name || '名').slice(0, 1), error: '' });
    } catch (e) {
      this.setData({ error: e.message || '主页加载失败', lawyer: null });
    }
  },
  async ensureAuthorized() {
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
  async call() {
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
}));
