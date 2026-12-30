const { request } = require('../../../utils/request');
const { photoSrc } = require('../../../utils/session');
const { withShare, createPersonalPoster } = require('../../../utils/share');

Page(withShare({
  data: { loading: true, error: '', image: '' },
  onLoad() {
    this.build();
  },
  async build() {
    this.setData({ loading: true, error: '', image: '' });
    try {
      const me = await request({ url: '/mp/lawyer/me', toast: false });
      const lawyer = me && me.lawyer;
      if (!lawyer) {
        this.setData({ loading: false, error: '还没有个人资料，请先去填写主页' });
        return;
      }
      let code = '';
      try {
        const qr = await request({ url: '/mp/lawyer/wxacode', toast: false });
        code = qr.image || '';
      } catch (e) {
        code = '';
      }
      const image = await createPersonalPoster(
        {
          name: lawyer.name || '',
          firm: lawyer.firm || '',
          phone: lawyer.phone || '',
          intro: lawyer.intro || '',
          caseTypes: lawyer.caseTypes || [],
          photo: photoSrc(lawyer.photoUrl || ''),
        },
        code,
      );
      this.setData({ image, loading: false });
    } catch (e) {
      this.setData({ loading: false, error: (e && e.message) || '海报生成失败' });
    }
  },
  save() {
    const path = this.data.image;
    if (!path) return;
    wx.saveImageToPhotosAlbum({
      filePath: path,
      success: () => wx.showToast({ title: '已保存到相册', icon: 'success' }),
      fail: (err) => {
        const msg = (err && err.errMsg) || '';
        if (msg.indexOf('auth') >= 0) {
          wx.showModal({
            title: '需要相册权限',
            content: '请在设置中允许保存图片到相册',
            confirmText: '去设置',
            success: (res) => {
              if (res.confirm) wx.openSetting({});
            },
          });
          return;
        }
        wx.showToast({ title: '保存失败', icon: 'none' });
      },
    });
  },
  shareImage() {
    const path = this.data.image;
    if (!path) return;
    if (typeof wx.showShareImageMenu === 'function') {
      wx.showShareImageMenu({
        path,
        fail: () => wx.showToast({ title: '请先保存到相册后分享', icon: 'none' }),
      });
      return;
    }
    this.save();
  },
}));
