const { request } = require('./request');

const EXT_BY_FORMAT = {
  image: ['jpg', 'jpeg', 'png', 'webp', 'gif'],
  pdf: ['pdf'],
  word: ['doc', 'docx'],
  excel: ['xls', 'xlsx'],
};

const FORMAT_NAME = { image: '图片', pdf: 'PDF', word: 'Word', excel: 'Excel' };

function extOfName(name) {
  const text = String(name || '');
  const base = text.split(/[\\/]/).pop().split('?')[0];
  const i = base.lastIndexOf('.');
  return i >= 0 ? base.slice(i + 1).toLowerCase() : '';
}

function formatSize(size) {
  const n = Number(size) || 0;
  if (n < 1024) return n + ' B';
  if (n < 1024 * 1024) return Math.round(n / 1024) + ' KB';
  return (n / 1024 / 1024).toFixed(1) + ' MB';
}

function isImageExt(ext) {
  return ['jpg', 'jpeg', 'png', 'webp', 'gif'].indexOf(ext) >= 0;
}

/** 由字段配置算出小程序可用的选择方式与后缀列表 */
function metaOf(field) {
  const formats = Array.isArray(field.formats) && field.formats.length ? field.formats : ['image', 'pdf', 'word', 'excel'];
  const exts = [];
  formats.forEach((f) => {
    (EXT_BY_FORMAT[f] || []).forEach((e) => {
      if (exts.indexOf(e) < 0) exts.push(e);
    });
  });
  return {
    image: formats.indexOf('image') >= 0,
    file: formats.some((f) => f && f !== 'image'),
    exts,
    maxCount: Math.max(1, Number(field.maxCount) || 1),
    tip: formats.map((f) => FORMAT_NAME[f] || f).join(' / '),
  };
}

function fileSizeOf(path) {
  return new Promise((resolve) => {
    wx.getFileSystemManager().getFileInfo({
      filePath: path,
      success: (res) => resolve(res.size || 0),
      fail: () => resolve(0),
    });
  });
}

function uploadToQiniu(ticket, file, onProgress) {
  return new Promise((resolve, reject) => {
    const task = wx.uploadFile({
      url: ticket.host,
      filePath: file.path,
      name: 'file',
      formData: { token: ticket.token, key: ticket.key },
      timeout: 120000,
      success: (res) => {
        let body = {};
        try {
          body = JSON.parse(res.data || '{}');
        } catch (e) {
          body = {};
        }
        if (res.statusCode === 200 && body.key) resolve(body);
        else reject(new Error(qiniuError(body) || '上传失败，请重试'));
      },
      fail: () => reject(new Error('上传失败，请检查网络后重试')),
    });
    if (task && task.onProgressUpdate && onProgress) {
      task.onProgressUpdate((e) => onProgress(e.progress || 0));
    }
  });
}

function qiniuError(body) {
  if (!body) return '';
  if (body.error === 'file exists') return '该文件已上传过，请重新选择';
  if (body.error === 'file size exceeds limit') return '文件超过大小限制';
  return body.error || '';
}

/**
 * 上传单个附件：后端签发凭证 → 小程序直传七牛 → 后端确认。
 * file: { path, name, size }
 */
async function uploadAttachment(caseTypeId, field, file, onProgress) {
  const ext = extOfName(file.name) || extOfName(file.path);
  const name = file.name || '附件.' + ext;
  const size = Number(file.size) || (await fileSizeOf(file.path));
  const ticket = await request({
    url: '/mp/attachments/ticket',
    method: 'POST',
    data: { caseTypeId, fieldId: field.id, name, size },
    toast: false,
  });
  await uploadToQiniu(ticket, file, onProgress);
  const done = await request({
    url: '/mp/attachments/' + ticket.id + '/complete',
    method: 'POST',
    data: {},
    toast: false,
  });
  const finalExt = done.ext || ext || 'file';
  return {
    id: done.id,
    name: done.name || name,
    ext: finalExt,
    size: done.size || size,
    sizeText: formatSize(done.size || size),
    isImage: !!done.isImage,
    localPath: file.path || '',
  };
}

/** 删除尚未提交的附件（失败不阻塞界面） */
function discardAttachment(id) {
  if (!id) return Promise.resolve();
  return request({ url: '/mp/attachments/' + id + '/discard', method: 'POST', data: {}, toast: false }).catch(() => null);
}

/** 后端返回的是相对路径，小程序里要拼上 API_BASE */
function fileSrc(url) {
  if (!url) return '';
  if (/^https?:\/\//.test(url) || url.startsWith('data:')) return url;
  const { API_BASE } = require('../config');
  return API_BASE + url;
}

/** 把线索详情里的 formAnswers 转成 WXML 可直接渲染的结构 */
function normalizeAnswers(formAnswers) {
  return (formAnswers || []).map((a) => {
    const files = (a.files || []).map((f, index) => ({
      id: f.id,
      fi: index,
      name: f.name,
      ext: f.ext,
      size: f.size,
      sizeText: formatSize(f.size),
      isImage: !!f.isImage,
      restricted: !!f.restricted,
      src: f.isImage ? fileSrc(f.url) : '',
      url: fileSrc(f.url),
      downloadUrl: fileSrc(f.downloadUrl),
      extText: String(f.ext || '').toUpperCase(),
    }));
    return {
      label: a.label,
      value: a.value,
      files,
      hasFiles: files.length > 0,
      images: files.filter((f) => f.isImage && f.src),
      docs: files.filter((f) => !f.isImage),
    };
  });
}

/** 点击附件：图片用 wx.previewImage，文档先 downloadFile 再 openDocument */
function openFile(file, images) {
  if (!file) return;
  if (file.restricted || !file.url) {
    wx.showToast({ title: '暂无权限查看该附件', icon: 'none' });
    return;
  }
  if (file.isImage) {
    const urls = (images || [file]).map((f) => f.src || f.url).filter(Boolean);
    if (!urls.length) return;
    wx.previewImage({ urls, current: file.src || file.url });
    return;
  }
  wx.showLoading({ title: '打开中', mask: true });
  wx.downloadFile({
    url: file.url,
    timeout: 60000,
    success: (res) => {
      wx.hideLoading();
      if (res.statusCode !== 200) {
        wx.showToast({ title: '文件下载失败', icon: 'none' });
        return;
      }
      const open = (filePath) =>
        wx.openDocument({
          filePath,
          fileType: openType(file.ext),
          showMenu: true,
          fail: () => wx.showToast({ title: '该文件暂不支持预览', icon: 'none' }),
        });
      const typed = res.tempFilePath.indexOf('.' + file.ext) >= 0;
      if (typed) {
        open(res.tempFilePath);
        return;
      }
      // 临时路径可能没有扩展名，先补一个带后缀的副本再打开
      const destPath = wx.env.USER_DATA_PATH + '/open_' + Date.now() + '.' + file.ext;
      wx.getFileSystemManager().copyFile({
        srcPath: res.tempFilePath,
        destPath,
        success: () => open(destPath),
        fail: () => open(res.tempFilePath),
      });
    },
    fail: () => {
      wx.hideLoading();
      wx.showToast({ title: '文件下载失败', icon: 'none' });
    },
  });
}

function openType(ext) {
  const e = String(ext || '').toLowerCase();
  if (['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx'].indexOf(e) >= 0) return e;
  return undefined;
}

module.exports = {
  metaOf,
  uploadAttachment,
  discardAttachment,
  formatSize,
  isImageExt,
  extOfName,
  fileSrc,
  normalizeAnswers,
  openFile,
};
