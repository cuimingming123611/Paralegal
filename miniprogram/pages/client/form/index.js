const { intake } = require('../../../utils/session');
const attachment = require('../../../utils/attachment');

const { withShare } = require('../../../utils/share');
Page(withShare({
  data: { caseTypeId: '', caseName: '', fields: [], answers: {}, onMap: {}, meta: {}, uploading: {}, progress: {} },
  onLoad() {
    const data = intake();
    if (!data.caseTypeId) {
      wx.navigateBack();
      return;
    }
    const answers = data.answers || {};
    const fields = data.fields || [];
    const meta = {};
    fields.forEach((f) => {
      if (f.type === 'attachment') meta[f.id] = attachment.metaOf(f);
    });
    this.setData({
      caseTypeId: data.caseTypeId,
      caseName: data.caseName,
      fields,
      answers,
      meta,
      onMap: mapOf(fields, answers),
      done: filled(fields, answers),
    });
  },
  onText(e) {
    this.setAnswer(e.currentTarget.dataset.id, e.detail.value);
  },
  onDate(e) {
    this.setAnswer(e.currentTarget.dataset.id, e.detail.value);
  },
  onChip(e) {
    const { id, type, opt } = e.currentTarget.dataset;
    const answers = { ...this.data.answers };
    if (type === 'multi') {
      const list = Array.isArray(answers[id]) ? answers[id].slice() : [];
      const i = list.indexOf(opt);
      if (i >= 0) list.splice(i, 1);
      else list.push(opt);
      answers[id] = list;
    } else {
      answers[id] = opt;
    }
    this.setData({ answers, onMap: mapOf(this.data.fields, answers), done: filled(this.data.fields, answers) });
  },
  setAnswer(id, value) {
    const answers = { ...this.data.answers, [id]: value };
    this.setData({ answers, onMap: mapOf(this.data.fields, answers), done: filled(this.data.fields, answers) });
  },

  /* ---------- 附件上传 ---------- */
  addAttachment(e) {
    const id = e.currentTarget.dataset.id;
    const field = this.data.fields.find((f) => f.id === id);
    const meta = this.data.meta[id];
    if (!field || !meta) return;
    if (this.data.uploading[id]) return;
    const current = this.data.answers[id] || [];
    const remain = meta.maxCount - current.length;
    if (remain <= 0) {
      wx.showToast({ title: '最多上传 ' + meta.maxCount + ' 个附件', icon: 'none' });
      return;
    }
    if (meta.image && meta.file) {
      wx.showActionSheet({
        itemList: ['选择图片', '从微信聊天选择文件'],
        success: (res) => {
          if (res.tapIndex === 0) this.pickImages(field, remain);
          else this.pickFiles(field, remain);
        },
      });
      return;
    }
    if (meta.image) this.pickImages(field, remain);
    else this.pickFiles(field, remain);
  },
  pickImages(field, remain) {
    wx.chooseMedia({
      count: remain,
      mediaType: ['image'],
      sizeType: ['original', 'compressed'],
      success: (res) => {
        const files = (res.tempFiles || []).map((f, i) => ({
          path: f.tempFilePath,
          size: f.size || 0,
          name: '图片' + (i + 1) + '.' + (attachment.extOfName(f.tempFilePath) || 'jpg'),
        }));
        this.uploadList(field, files);
      },
    });
  },
  pickFiles(field, remain) {
    const meta = this.data.meta[field.id];
    wx.chooseMessageFile({
      count: remain,
      type: 'file',
      extension: meta.exts,
      success: (res) => {
        const files = (res.tempFiles || []).map((f) => ({
          path: f.path,
          size: f.size || 0,
          name: f.name || '附件',
        }));
        this.uploadList(field, files);
      },
    });
  },
  async uploadList(field, files) {
    const id = field.id;
    if (!files.length) return;
    this.setData({ uploading: { ...this.data.uploading, [id]: true }, progress: { ...this.data.progress, [id]: 0 } });
    try {
      for (let i = 0; i < files.length; i++) {
        const result = await attachment.uploadAttachment(this.data.caseTypeId, field, files[i], (p) => {
          const overall = Math.round(((i + p / 100) / files.length) * 100);
          this.setData({ progress: { ...this.data.progress, [id]: overall } });
        });
        const list = (this.data.answers[id] || []).concat([result]);
        this.setData({ answers: { ...this.data.answers, [id]: list } });
      }
    } catch (err) {
      wx.showToast({ title: (err && err.message) || '附件上传失败', icon: 'none' });
    } finally {
      this.setData({
        uploading: { ...this.data.uploading, [id]: false },
        progress: { ...this.data.progress, [id]: 0 },
        done: filled(this.data.fields, this.data.answers),
      });
    }
  },
  removeAttachment(e) {
    const { id, aid } = e.currentTarget.dataset;
    const current = this.data.answers[id] || [];
    if (!current.find((x) => x.id === aid)) return;
    attachment.discardAttachment(aid);
    const answers = { ...this.data.answers, [id]: current.filter((x) => x.id !== aid) };
    this.setData({ answers, done: filled(this.data.fields, answers) });
  },
  previewAttachment(e) {
    const { id, aid } = e.currentTarget.dataset;
    const files = this.data.answers[id] || [];
    const target = files.find((x) => x.id === aid);
    if (!target || !target.localPath) return;
    if (target.isImage) {
      const urls = files.filter((x) => x.isImage && x.localPath).map((x) => x.localPath);
      wx.previewImage({ urls, current: target.localPath });
      return;
    }
    wx.openDocument({ filePath: target.localPath, showMenu: true });
  },
  next() {
    if (this.data.uploading && Object.keys(this.data.uploading).some((k) => this.data.uploading[k])) {
      wx.showToast({ title: '附件上传中，请稍候', icon: 'none' });
      return;
    }
    const missing = this.data.fields.find((f) => {
      if (!f.required) return false;
      const value = this.data.answers[f.id];
      return Array.isArray(value) ? !value.length : !String(value || '').trim();
    });
    if (missing) {
      wx.showToast({ title: `请填写「${missing.label}」`, icon: 'none' });
      return;
    }
    const data = intake();
    data.answers = this.data.answers;
    data.formAnswers = this.data.fields
      .map((f) => {
        const value = this.data.answers[f.id];
        if (f.type === 'attachment') {
          const files = Array.isArray(value) ? value : [];
          if (!files.length) return null;
          const names = files.map((x) => x.name);
          return {
            fieldId: f.id,
            label: f.label,
            value: '已上传 ' + files.length + ' 个附件：' + names.slice(0, 3).join('、') + (names.length > 3 ? ' 等' : ''),
            files: files.map((x) => ({ id: x.id })),
          };
        }
        const text = Array.isArray(value) ? value.join('、') : String(value || '').trim();
        return text ? { label: f.label, value: text } : null;
      })
      .filter(Boolean);
    wx.navigateTo({ url: '/pages/client/describe/index' });
  },
}));

function filled(fields, answers) {
  return !fields.some((f) => {
    if (!f.required) return false;
    const value = answers[f.id];
    return Array.isArray(value) ? !value.length : !String(value || '').trim();
  });
}

function mapOf(fields, answers) {
  const onMap = {};
  fields.forEach((f) => {
    const value = answers[f.id];
    const list = Array.isArray(value) ? value : value ? [value] : [];
    list.forEach((opt) => {
      onMap[f.id + '::' + opt] = true;
    });
  });
  return onMap;
}