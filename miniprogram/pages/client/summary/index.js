const { intake } = require('../../../utils/session');
const { postSse } = require('../../../utils/sse');
const { request } = require('../../../utils/request');

const { withShare } = require('../../../utils/share');
Page(withShare({
  data: { phase: 'loading', summary: null, error: '', name: '', phone: '', canSubmit: false, submitting: false, submitted: false },
  onLoad() {
    const data = intake();
    if (!data.caseTypeId) {
      wx.navigateBack();
      return;
    }
    this.start();
  },
  onUnload() {
    if (this.task) this.task.abort();
  },
  start() {
    const data = intake();
    this.setData({ phase: 'loading', error: '', summary: null });
    this.task = postSse(
      '/mp/ai/summary',
      {
        caseTypeId: data.caseTypeId,
        formAnswers: data.formAnswers,
        description: data.description,
        followupQA: data.followupQA,
      },
      {
        onDelta() {},
        onDone: (d) => {
          this.task = null;
          const summary = d.summary || {};
          summary.timeline = summary.timeline || [];
          summary.evidence = Array.isArray(summary.evidence) ? summary.evidence : summary.evidence ? [summary.evidence] : [];
          data.summary = summary;
          this.setData({ phase: 'done', summary });
        },
        onError: (m) => {
          this.task = null;
          this.setData({ phase: 'error', error: m });
        },
      },
    );
  },
  onName(e) {
    const name = e.detail.value;
    this.setData({ name, canSubmit: ready(name, this.data.phone) });
  },
  onPhone(e) {
    const phone = e.detail.value;
    this.setData({ phone, canSubmit: ready(this.data.name, phone) });
  },
  async submit() {
    if (this._locked) return;
    const name = String(this.data.name || '').trim();
    const phone = String(this.data.phone || '').trim();
    if (!name) return wx.showToast({ title: '请填写称呼', icon: 'none' });
    if (!/^1\d{10}$/.test(phone)) return wx.showToast({ title: '请填写 11 位手机号', icon: 'none' });
    const data = intake();
    this._locked = true;
    this.setData({ submitting: true });
    wx.showLoading({ title: '提交中', mask: true });
    try {
      await request({
        url: '/mp/client/leads',
        method: 'POST',
        toast: false,
        timeout: 60000,
        data: {
          lawyerId: data.lawyerId,
          caseTypeId: data.caseTypeId,
          name,
          phone,
          description: data.description,
          formAnswers: data.formAnswers,
          followupQA: data.followupQA,
          summary: data.summary,
          channel: '个人主页',
        },
      });
      getApp().globalData.intake = null;
      this.setData({ submitted: true, submitting: false });
      this.leaveToRecords();
    } catch (e) {
      this._locked = false;
      this.setData({ submitting: false });
      const message = (e && e.message) || '提交失败，请重试';
      wx.hideLoading({
        complete: () => wx.showModal({ title: '提交失败', content: message, showCancel: false }),
      });
    }
  },
  leaveToRecords() {
    const url = '/pages/client/records/index?ok=1';
    let gone = false;
    const go = () => {
      if (gone) return;
      gone = true;
      wx.reLaunch({
        url,
        fail: () => {
          wx.redirectTo({
            url,
            fail: () => {
              gone = false;
              wx.showModal({
                title: '已提交',
                content: '内容已提交，请打开底部「咨询记录」查看。请勿再次提交。',
                showCancel: false,
              });
            },
          });
        },
      });
    };
    wx.hideLoading({ complete: go });
    setTimeout(go, 400);
  },
}));

function ready(name, phone) {
  return !!(String(name || '').trim() && /^1\d{10}$/.test(String(phone || '').trim()));
}
