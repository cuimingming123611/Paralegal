const { request } = require('../../../utils/request');
const { ensureLogin, setViewLawyer, photoSrc } = require('../../../utils/session');
const { withShare } = require('../../../utils/share');

function emptyForm() {
  return { id: '', name: '', phone: '', firm: '', city: '', years: '', field: '', intro: '', accept: [], photoUrl: '', verified: false };
}

function fileSize(path) {
  return new Promise((resolve, reject) => {
    wx.getFileSystemManager().getFileInfo({
      filePath: path,
      success: (res) => resolve(res.size),
      fail: reject,
    });
  });
}

function compress(path, quality) {
  return new Promise((resolve) => {
    wx.compressImage({
      src: path,
      quality,
      compressedWidth: 480,
      success: (res) => resolve(res.tempFilePath),
      fail: () => resolve(path),
    });
  });
}

async function shrinkPhoto(path) {
  let current = path;
  for (const quality of [40, 20, 10]) {
    current = await compress(current, quality);
    const size = await fileSize(current).catch(() => 0);
    if (size && size <= 48 * 1024) return current;
  }
  const size = await fileSize(current).catch(() => 0);
  if (size > 48 * 1024) throw new Error('图片仍然过大，请换一张较小的照片');
  return current;
}

function readDataUrl(path) {
  return new Promise((resolve, reject) => {
    wx.getFileSystemManager().readFile({
      filePath: path,
      encoding: 'base64',
      success: (file) => resolve(`data:image/jpeg;base64,${file.data}`),
      fail: reject,
    });
  });
}

Page(withShare({
  data: { ready: false, error: '', form: emptyForm(), types: [], onMap: {}, photo: '', agreed: false },
  onLoad() {
    this.load();
  },
  async load() {
    this.setData({ error: '' });
    try {
      await ensureLogin();
      const [me, types] = await Promise.all([
        request({ url: '/mp/lawyer/me', toast: false }),
        request({ url: '/mp/catalog/case-types', auth: false, toast: false }),
      ]);
      this.showLawyer(me.lawyer, types || []);
    } catch (e) {
      this.setData({ error: e.message || '加载失败', ready: true });
    }
  },
  showLawyer(lawyer, types) {
    const list = types || this.data.types || [];
    const enabledIds = new Set(list.map((item) => item.id));
    const accept = ((lawyer && lawyer.accept) || []).filter((id) => enabledIds.has(id));
    const form = lawyer ? { ...emptyForm(), ...lawyer, accept } : emptyForm();
    const onMap = {};
    form.accept.forEach((id) => (onMap[id] = true));
    this.setData({
      ready: true,
      form,
      types: list,
      onMap,
      photo: this.pendingPhoto || photoSrc(form.photoUrl),
      error: '',
    });
    this.pendingPhoto = '';
  },
  onInput(e) {
    this.setData({ form: { ...this.data.form, [e.currentTarget.dataset.k]: e.detail.value } });
  },
  toggle(e) {
    const id = e.currentTarget.dataset.id;
    const accept = (this.data.form.accept || []).slice();
    const i = accept.indexOf(id);
    if (i >= 0) accept.splice(i, 1);
    else accept.push(id);
    const onMap = {};
    accept.forEach((x) => (onMap[x] = true));
    this.setData({ form: { ...this.data.form, accept }, onMap });
  },
  toggleAgree() {
    this.setData({ agreed: !this.data.agreed });
  },
  openDoc(e) {
    wx.navigateTo({ url: '/pages/lawyer/legal/index?kind=' + e.currentTarget.dataset.kind });
  },
  payload() {
    const form = this.data.form;
    return {
      name: (form.name || '').trim(),
      phone: (form.phone || '').trim(),
      firm: form.firm || '',
      city: form.city || '',
      years: form.years || '',
      field: form.field || '',
      intro: form.intro || '',
      accept: form.accept || [],
    };
  },
  valid() {
    if (!this.data.agreed) {
      wx.showToast({ title: '请先阅读并同意协议和政策', icon: 'none' });
      return null;
    }
    const data = this.payload();
    if (!data.name) {
      wx.showToast({ title: '请填写姓名', icon: 'none' });
      return null;
    }
    if (!/^1\d{10}$/.test(data.phone)) {
      wx.showToast({ title: '请填写正确的联系电话', icon: 'none' });
      return null;
    }
    return data;
  },
  async persist() {
    const data = this.valid();
    if (!data) return null;
    const creating = !this.data.form.id;
    let lawyer;
    if (creating) {
      try {
        lawyer = await request({ url: '/mp/lawyer/register', method: 'POST', data });
      } catch (e) {
        const me = await request({ url: '/mp/lawyer/me', toast: false }).catch(() => null);
        if (!me || !me.lawyer) throw e;
        lawyer = await request({ url: '/mp/lawyer/profile', method: 'PUT', data });
      }
    } else {
      lawyer = await request({ url: '/mp/lawyer/profile', method: 'PUT', data });
    }
    wx.setStorageSync('me_lawyer', { id: lawyer.id, name: lawyer.name, status: lawyer.status });
    let photoWarning = '';
    if (this.pendingPhoto) {
      try {
        const saved = await request({ url: '/mp/lawyer/photo', method: 'POST', data: { dataUrl: this.pendingPhoto }, toast: false });
        lawyer = { ...lawyer, photoUrl: saved.photoUrl };
        this.pendingPhoto = '';
      } catch (e) {
        photoWarning = e.message || '照片上传失败';
      }
    }
    this.showLawyer(lawyer, this.data.types);
    return { lawyer, photoWarning, creating };
  },
  leaveAfterSave() {
    const stack = getCurrentPages();
    const prev = stack.length > 1 ? stack[stack.length - 2].route : '';
    if (prev === 'pages/lawyer/profile/index') wx.navigateBack();
    else wx.redirectTo({ url: '/pages/lawyer/profile/index' });
  },
  async save() {
    try {
      const saved = await this.persist();
      if (!saved) return;
      wx.showToast({ title: saved.photoWarning ? '资料已保存，照片未上传' : '已保存', icon: 'none' });
      setTimeout(() => this.leaveAfterSave(), 600);
    } catch (e) {
      wx.showToast({ title: e.message || '保存失败', icon: 'none' });
    }
  },
  choosePhoto() {
    wx.chooseImage({
      count: 1,
      sizeType: ['compressed'],
      success: async (res) => {
        try {
          const path = await shrinkPhoto(res.tempFilePaths[0]);
          const dataUrl = await readDataUrl(path);
          if (!this.data.form.id) {
            this.pendingPhoto = dataUrl;
            this.setData({ photo: dataUrl });
            return;
          }
          const saved = await request({ url: '/mp/lawyer/photo', method: 'POST', data: { dataUrl }, toast: false });
          this.setData({ photo: photoSrc(saved.photoUrl), form: { ...this.data.form, photoUrl: saved.photoUrl } });
        } catch (e) {
          wx.showToast({ title: e.message || '照片上传失败', icon: 'none' });
        }
      },
    });
  },
  preview() {
    if (!this.data.form.id) {
      wx.showToast({ title: '请先保存后再预览', icon: 'none' });
      return;
    }
    setViewLawyer(this.data.form.id);
    wx.navigateTo({ url: '/pages/client/home/index?lawyerId=' + this.data.form.id });
  },
}));
