const { viewLawyerId, photoSrc } = require('./session');

const WIDTH = 600;
const HEIGHT = 480;

const cache = {};

function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function fitText(ctx, text, maxWidth) {
  const value = String(text || '');
  if (ctx.measureText(value).width <= maxWidth) return value;
  let out = value;
  while (out.length > 1 && ctx.measureText(out + '…').width > maxWidth) out = out.slice(0, -1);
  return out + '…';
}

function createCanvas() {
  const canvas = wx.createOffscreenCanvas({ type: '2d', width: WIDTH, height: HEIGHT });
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  return canvas;
}

function fileNameFor(key) {
  let hash = 0;
  const text = String(key);
  for (let i = 0; i < text.length; i++) hash = (hash * 31 + text.charCodeAt(i)) >>> 0;
  return `lst-share-${hash.toString(16)}.png`;
}

function loadImage(canvas, src) {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = canvas.createImage();
    let done = false;
    const finish = (value) => {
      if (done) return;
      done = true;
      resolve(value);
    };
    const timer = setTimeout(() => finish(null), 1600);
    img.onload = () => {
      clearTimeout(timer);
      finish(img);
    };
    img.onerror = () => {
      clearTimeout(timer);
      finish(null);
    };
    img.src = src;
  });
}

function exportCanvas(canvas, fileName) {
  return new Promise((resolve, reject) => {
    const writeDataUrl = (dataUrl) => {
      const body = String(dataUrl || '');
      const mark = body.indexOf('base64,');
      if (mark < 0) {
        reject(new Error('empty image'));
        return;
      }
      const filePath = `${wx.env.USER_DATA_PATH}/${fileName}`;
      wx.getFileSystemManager().writeFile({
        filePath,
        data: body.slice(mark + 7),
        encoding: 'base64',
        success: () => resolve(filePath),
        fail: reject,
      });
    };
    wx.canvasToTempFilePath({
      canvas,
      x: 0,
      y: 0,
      width: WIDTH,
      height: HEIGHT,
      destWidth: WIDTH,
      destHeight: HEIGHT,
      fileType: 'png',
      success: (res) => resolve(res.tempFilePath),
      fail: () => {
        try {
          writeDataUrl(canvas.toDataURL('image/png'));
        } catch (err) {
          reject(err);
        }
      },
    });
  });
}

function drawBoot(ctx) {
  ctx.fillStyle = '#1d3a6e';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.fillStyle = '#c9a24a';
  roundRect(ctx, 64, 118, 88, 8, 4);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 78px sans-serif';
  ctx.fillText('律述通', 64, 230);
  ctx.font = '34px sans-serif';
  ctx.fillText('制作你的获客名片', 64, 292);
  ctx.fillStyle = 'rgba(255,255,255,0.82)';
  ctx.font = '26px sans-serif';
  ctx.fillText('分享个人名片，在线补充情况', 64, 360);
}

function drawCover(ctx, img, x, y, w, h) {
  const iw = img.width || w;
  const ih = img.height || h;
  const scale = Math.max(w / iw, h / ih);
  const dw = iw * scale;
  const dh = ih * scale;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

function drawPortrait(ctx, img, name, x, y, w, h) {
  ctx.save();
  roundRect(ctx, x, y, w, h, 12);
  ctx.clip();
  if (img) {
    drawCover(ctx, img, x, y, w, h);
  } else {
    ctx.fillStyle = '#1d3a6e';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 64px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText((name || '名').slice(0, 1), x + w / 2, y + h / 2);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }
  ctx.restore();
}

function drawLawyer(ctx, img, profile) {
  const headerH = 108;
  const photoX = 48;
  const photoY = 140;
  const photoW = 150;
  const photoH = 210;
  const textX = photoX + photoW + 28;

  ctx.fillStyle = '#e7eef8';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.fillStyle = '#1d3a6e';
  ctx.fillRect(0, 0, WIDTH, headerH);
  ctx.fillStyle = '#c9a24a';
  roundRect(ctx, 48, 42, 72, 8, 4);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 36px sans-serif';
  ctx.fillText('个人主页', 48, 86);

  drawPortrait(ctx, img, profile.name, photoX, photoY, photoW, photoH);

  ctx.fillStyle = '#142033';
  ctx.font = 'bold 46px sans-serif';
  ctx.fillText(fitText(ctx, profile.name || '个人主页', 330), textX, 196);
  ctx.fillStyle = '#5c6b82';
  ctx.font = '28px sans-serif';
  ctx.fillText(fitText(ctx, profile.firm || '单位待补充', 330), textX, 250);
  ctx.fillStyle = '#1d3a6e';
  ctx.fillText(fitText(ctx, profile.phone || '电话待补充', 330), textX, 304);

  ctx.fillStyle = '#1d3a6e';
  roundRect(ctx, 48, 384, WIDTH - 96, 64, 16);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '30px sans-serif';
  ctx.fillText('打开查看联系方式', 168, 426);
}

function remember(key, filePath) {
  cache[key] = filePath;
  return filePath;
}

function bootPoster() {
  const key = 'boot';
  if (cache[key]) return Promise.resolve(cache[key]);
  const canvas = createCanvas();
  const ctx = canvas.getContext('2d');
  drawBoot(ctx);
  return exportCanvas(canvas, fileNameFor(key)).then((path) => remember(key, path));
}

function lawyerPoster(profile) {
  const key = ['lawyer', profile.name, profile.firm, profile.phone, profile.photo].join('|');
  if (cache[key]) return Promise.resolve(cache[key]);
  const canvas = createCanvas();
  return loadImage(canvas, profile.photo).then((img) => {
    const ctx = canvas.getContext('2d');
    drawLawyer(ctx, img, profile);
    return exportCanvas(canvas, fileNameFor(key)).then((path) => remember(key, path));
  });
}

function posterFor(kind, profile) {
  if (kind === 'lawyer') return lawyerPoster(profile || {});
  return bootPoster();
}



function routeOf(page) {
  return (page && page.route) || '';
}

function isClientPage(page) {
  return routeOf(page).indexOf('pages/client/') === 0;
}

function isCardShare(page, res) {
  return routeOf(page) === 'pages/lawyer/card/index' && res && res.from === 'button';
}

function httpImage(url) {
  return /^https?:\/\//.test(url || '') ? url : '';
}

function lawyerProfile(page) {
  const data = page && page.data;
  const pageLawyer = data && data.lawyer && data.lawyer.name ? data.lawyer : null;
  const cached = getApp().globalData && getApp().globalData.lawyer;
  const lawyer = pageLawyer || (cached && cached.name ? cached : null) || {};
  const photo = httpImage(data && data.photo) || httpImage(photoSrc(lawyer.photoUrl || ''));
  return {
    name: lawyer.name || '个人主页',
    firm: lawyer.firm || '',
    phone: lawyer.phone || '',
    photo,
  };
}

function lawyerHome(page, id) {
  const profile = lawyerProfile(page);
  return {
    kind: 'lawyer',
    profile,
    title: profile.name && profile.name !== '个人主页' ? `${profile.name}的个人主页` : '个人主页',
    path: '/pages/client/home/index?lawyerId=' + id,
  };
}

function bootShare() {
  return {
    kind: 'boot',
    title: '律述通 · 制作你的获客名片',
    path: '/pages/boot/index',
  };
}

function shareTarget(page, res) {
  if (isClientPage(page)) {
    const id = viewLawyerId();
    return id ? lawyerHome(page, id) : bootShare();
  }
  if (isCardShare(page, res)) {
    const me = wx.getStorageSync('me_lawyer');
    const id = (page && page.data && page.data.lawyer && page.data.lawyer.id) || (me && me.id) || '';
    return id ? lawyerHome(page, id) : bootShare();
  }
  return bootShare();
}

function withImage(page, share) {
  return posterFor(share.kind, share.profile).then((imageUrl) => ({
    title: share.title,
    path: share.path,
    imageUrl,
  }));
}

function onShareAppMessage(res) {
  const share = shareTarget(this, res);
  return {
    title: share.title,
    path: share.path,
    promise: withImage(this, share).catch(() => ({ title: share.title, path: share.path })),
  };
}

function timelineQuery(share) {
  if (share.kind !== 'lawyer') return 'tl=boot';
  const id = (share.path.split('lawyerId=')[1] || '').split('&')[0];
  return 'tl=home&lawyerId=' + id;
}

function onShareTimeline() {
  const share = shareTarget(this);
  const query = timelineQuery(share);
  return {
    title: share.title,
    query,
    promise: withImage(this, share).then((ready) => ({ title: ready.title, query, imageUrl: ready.imageUrl })).catch(() => ({ title: share.title, query })),
  };
}

function redirectTimeline(page, options) {
  if (!options || !options.tl) return false;
  const route = page.route || '';
  if (options.tl === 'boot' && route !== 'pages/boot/index') {
    wx.reLaunch({ url: '/pages/boot/index' });
    return true;
  }
  if (options.tl === 'home' && options.lawyerId && route !== 'pages/client/home/index') {
    wx.reLaunch({ url: '/pages/client/home/index?lawyerId=' + options.lawyerId });
    return true;
  }
  return false;
}

function withShare(config) {
  const prevShow = config.onShow;
  const prevLoad = config.onLoad;
  config.onShow = function () {
    wx.showShareMenu({ menus: ['shareAppMessage', 'shareTimeline'] });
    const share = shareTarget(this);
    posterFor(share.kind, share.profile).catch(() => {});
    if (prevShow) prevShow.apply(this, arguments);
  };
  config.onLoad = function (options) {
    if (redirectTimeline(this, options)) return;
    if (prevLoad) prevLoad.apply(this, arguments);
  };
  config.onShareAppMessage = onShareAppMessage;
  config.onShareTimeline = onShareTimeline;
  return config;
}

module.exports = { withShare };
