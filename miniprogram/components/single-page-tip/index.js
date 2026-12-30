const { request } = require('../../utils/request');
const { photoSrc } = require('../../utils/session');

/**
 * 朋友圈单页模式落地组件：
 * - 有 lawyerId：直接展示该律师的个人主页（公开接口，无需登录）
 * - 没有 lawyerId 或加载中/失败：展示「前往小程序」提示卡片
 */
Component({
  properties: {
    show: { type: Boolean, value: false },
    lawyerId: { type: String, value: '' },
  },
  data: { lawyer: null, photo: '', initial: '', error: '', loading: false },
  observers: {
    'show, lawyerId': function (show, lawyerId) {
      if (!show || !lawyerId) return;
      if (this.data.lawyer && this.data.lawyer.id === lawyerId) return;
      this.load(lawyerId);
    },
  },
  methods: {
    async load(id) {
      if (this._loading === id) return;
      this._loading = id;
      this.setData({ loading: true, error: '' });
      try {
        const lawyer = await request({ url: '/mp/catalog/lawyers/' + id, auth: false, toast: false });
        this.setData({
          lawyer,
          photo: photoSrc(lawyer.photoUrl || ''),
          initial: (lawyer.name || '名').slice(0, 1),
          error: '',
          loading: false,
        });
      } catch (e) {
        this.setData({ lawyer: null, error: (e && e.message) || '主页加载失败', loading: false });
      } finally {
        if (this._loading === id) this._loading = '';
      }
    },
  },
});
