const { viewLawyerId, photoSrc, parseLawyerId } = require('./session');

const WIDTH = 600;
const HEIGHT = 480;
const POSTER_W = 750;
const POSTER_H = 1334;
const SINGLE_PAGE_SCENE = 1154;
/** 案件类型可用的图标 key；后台未配置或配置了未知 key 时回落到 contract。 */
const ICON_KEYS = ['labor', 'marriage', 'traffic', 'money', 'company', 'contract'];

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

function createCanvas(width, height) {
  const w = width || WIDTH;
  const h = height || HEIGHT;
  const canvas = wx.createOffscreenCanvas({ type: '2d', width: w, height: h });
  canvas.width = w;
  canvas.height = h;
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

function exportCanvas(canvas, fileName, width, height) {
  const w = width || WIDTH;
  const h = height || HEIGHT;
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
      width: w,
      height: h,
      destWidth: w,
      destHeight: h,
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

function wrapText(ctx, text, maxWidth, maxLines) {
  const value = String(text || '').replace(/\s+/g, ' ').trim();
  if (!value) return [];
  const lines = [];
  let line = '';
  for (let i = 0; i < value.length; i++) {
    const next = line + value[i];
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = value[i];
      if (lines.length === maxLines) break;
    } else {
      line = next;
    }
  }
  if (lines.length < maxLines && line) lines.push(line);
  if (lines.length === maxLines && value.length > lines.join('').length) {
    let last = lines[maxLines - 1];
    while (last.length > 1 && ctx.measureText(last + '…').width > maxWidth) last = last.slice(0, -1);
    lines[maxLines - 1] = last + '…';
  }
  return lines;
}

function normalizeColor(color, fallback) {
  const raw = String(color || '').trim();
  return /^#[0-9a-f]{6}$/i.test(raw) ? raw : fallback;
}

function hexToRgba(color, alpha) {
  const m = /^#([0-9a-f]{6})$/i.exec(String(color || ''));
  if (!m) return `rgba(29, 58, 110, ${alpha})`;
  const r = parseInt(m[1].slice(0, 2), 16);
  const g = parseInt(m[1].slice(2, 4), 16);
  const b = parseInt(m[1].slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/** 在 24x24 坐标系里绘制图标，再缩放到 size。 */
function drawCaseIcon(ctx, key, x, y, size, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 24, size / 24);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  switch (key) {
    case 'labor':
      roundRect(ctx, 2, 7, 20, 14, 3);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(16, 21);
      ctx.lineTo(16, 5);
      ctx.bezierCurveTo(16, 3.9, 15.1, 3, 14, 3);
      ctx.lineTo(10, 3);
      ctx.bezierCurveTo(8.9, 3, 8, 3.9, 8, 5);
      ctx.lineTo(8, 21);
      ctx.stroke();
      break;
    case 'marriage':
      ctx.beginPath();
      ctx.moveTo(12, 21);
      ctx.bezierCurveTo(5, 16, 4, 12.2, 4, 9.2);
      ctx.bezierCurveTo(4, 6.2, 6.4, 4, 8.9, 4);
      ctx.bezierCurveTo(10.4, 4, 11.5, 4.8, 12, 5.8);
      ctx.bezierCurveTo(12.5, 4.8, 13.6, 4, 15.1, 4);
      ctx.bezierCurveTo(17.6, 4, 20, 6.2, 20, 9.2);
      ctx.bezierCurveTo(20, 12.2, 19, 16, 12, 21);
      ctx.closePath();
      ctx.stroke();
      break;
    case 'traffic':
      ctx.beginPath();
      ctx.moveTo(3, 16);
      ctx.lineTo(3, 13);
      ctx.lineTo(5.2, 8.6);
      ctx.bezierCurveTo(5.8, 7.5, 6.8, 7, 8, 7);
      ctx.lineTo(16, 7);
      ctx.bezierCurveTo(17.2, 7, 18.2, 7.5, 18.8, 8.6);
      ctx.lineTo(21, 13);
      ctx.lineTo(21, 16);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(6.2, 11.2);
      ctx.lineTo(17.8, 11.2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(7, 17.3, 1.7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(17, 17.3, 1.7, 0, Math.PI * 2);
      ctx.stroke();
      break;
    case 'money':
      ctx.beginPath();
      ctx.arc(12, 12, 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(9, 8);
      ctx.lineTo(12, 12);
      ctx.lineTo(15, 8);
      ctx.moveTo(12, 12);
      ctx.lineTo(12, 17);
      ctx.moveTo(9, 13.6);
      ctx.lineTo(15, 13.6);
      ctx.stroke();
      break;
    case 'company':
      ctx.beginPath();
      ctx.moveTo(3, 21);
      ctx.lineTo(21, 21);
      ctx.moveTo(5, 21);
      ctx.lineTo(5, 7);
      ctx.lineTo(12, 3);
      ctx.lineTo(19, 7);
      ctx.lineTo(19, 21);
      ctx.stroke();
      [[9, 10], [15, 10], [9, 14], [15, 14], [9, 18], [15, 18]].forEach(([cx, cy]) => {
        ctx.beginPath();
        ctx.arc(cx, cy, 1.05, 0, Math.PI * 2);
        ctx.fill();
      });
      break;
    case 'profile':
      ctx.beginPath();
      ctx.arc(12, 8, 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(4, 21);
      ctx.bezierCurveTo(4, 16.8, 7.6, 14.5, 12, 14.5);
      ctx.bezierCurveTo(16.4, 14.5, 20, 16.8, 20, 21);
      ctx.stroke();
      break;
    case 'grid':
      roundRect(ctx, 4, 4, 7, 7, 1.8);
      ctx.stroke();
      roundRect(ctx, 13, 4, 7, 7, 1.8);
      ctx.stroke();
      roundRect(ctx, 4, 13, 7, 7, 1.8);
      ctx.stroke();
      roundRect(ctx, 13, 13, 7, 7, 1.8);
      ctx.stroke();
      break;
    case 'contract':
    default:
      ctx.beginPath();
      ctx.moveTo(6, 3);
      ctx.lineTo(14, 3);
      ctx.lineTo(19, 8);
      ctx.lineTo(19, 19);
      ctx.bezierCurveTo(19, 20.1, 18.1, 21, 17, 21);
      ctx.lineTo(6, 21);
      ctx.bezierCurveTo(4.9, 21, 4, 20.1, 4, 19);
      ctx.lineTo(4, 5);
      ctx.bezierCurveTo(4, 3.9, 4.9, 3, 6, 3);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(14, 3);
      ctx.lineTo(14, 8);
      ctx.lineTo(19, 8);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(8, 13);
      ctx.lineTo(15, 13);
      ctx.moveTo(8, 17);
      ctx.lineTo(13, 17);
      ctx.stroke();
      break;
  }
  ctx.restore();
}

/** 区块标题：左侧图标徽标 + 标题文字，返回标题区块底部 y。 */
function drawSectionTitle(ctx, iconKey, title, x, y) {
  ctx.fillStyle = '#eef3fb';
  roundRect(ctx, x, y, 40, 40, 12);
  ctx.fill();
  drawCaseIcon(ctx, iconKey, x + 9, y + 9, 22, '#1d3a6e');
  ctx.fillStyle = '#142033';
  ctx.font = 'bold 30px sans-serif';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(title, x + 52, y + 30);
  return y + 40;
}

function drawPersonal(ctx, photoImg, qrImg, profile) {
  const brand = '#1d3a6e';
  const accent = '#c9a24a';
  const ink = '#142033';
  const ink3 = '#5c6b82';

  ctx.fillStyle = brand;
  ctx.fillRect(0, 0, POSTER_W, POSTER_H);

  // 顶部品牌
  ctx.fillStyle = accent;
  roundRect(ctx, 56, 56, 96, 10, 5);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 46px sans-serif';
  ctx.fillText('律述通', 56, 120);
  ctx.font = '26px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.82)';
  ctx.fillText('个人名片 · 在线补充情况', 56, 162);

  // 白色主卡片
  const cardX = 56;
  const cardY = 200;
  const cardW = POSTER_W - 112;
  const cardH = 860;
  const cardBottom = cardY + cardH;
  ctx.fillStyle = '#f4f6f9';
  roundRect(ctx, cardX, cardY, cardW, cardH, 28);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  roundRect(ctx, cardX, cardY, cardW, cardH - 6, 28);
  ctx.fill();

  // 照片
  const photoX = cardX + 44;
  const photoY = cardY + 48;
  const photoW = 176;
  const photoH = 236;
  drawPortrait(ctx, photoImg, profile.name, photoX, photoY, photoW, photoH);

  // 姓名 / 单位 / 电话
  const textX = photoX + photoW + 32;
  const textW = cardW - 44 - photoW - 32 - 44;
  ctx.fillStyle = ink;
  ctx.font = 'bold 48px sans-serif';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(fitText(ctx, profile.name || '律师', textW), textX, photoY + 62);
  ctx.fillStyle = ink3;
  ctx.font = '28px sans-serif';
  ctx.fillText(fitText(ctx, profile.firm || '单位待补充', textW), textX, photoY + 116);
  ctx.fillStyle = brand;
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(fitText(ctx, profile.phone || '电话待补充', textW), textX, photoY + 170);

  const contentX = cardX + 44;
  const contentW = cardW - 88;
  let cursor = photoY + photoH + 48;

  // 个人履历（在擅长方向上面）
  const intro = String(profile.intro || '').trim();
  if (intro) {
    cursor = drawSectionTitle(ctx, 'profile', '个人履历', contentX, cursor);
    cursor += 14;
    ctx.fillStyle = ink3;
    ctx.font = '26px sans-serif';
    const lines = wrapText(ctx, intro, contentW, 3);
    lines.forEach((line) => {
      ctx.fillText(line, contentX, cursor + 28);
      cursor += 38;
    });
    cursor += 20;
  }

  // 擅长方向
  cursor = drawSectionTitle(ctx, 'grid', '擅长方向', contentX, cursor);
  cursor += 18;
  let chipX = contentX;
  let chipY = cursor;
  (profile.caseTypes || []).slice(0, 6).forEach((item) => {
    const label = String(item.name || '');
    if (!label) return;
    const color = normalizeColor(item.color, brand);
    const icon = item.icon && ICON_KEYS.indexOf(item.icon) >= 0 ? item.icon : 'contract';
    const iconSize = 26;
    ctx.font = '26px sans-serif';
    const w = 14 + iconSize + 10 + ctx.measureText(label).width + 20;
    if (chipX + w > contentX + contentW) {
      chipX = contentX;
      chipY += 68;
    }
    if (chipY + 56 > cardBottom - 24) return;
    const h = 56;
    ctx.fillStyle = hexToRgba(color, 0.12);
    roundRect(ctx, chipX, chipY, w, h, 28);
    ctx.fill();
    drawCaseIcon(ctx, icon, chipX + 14, chipY + (h - iconSize) / 2, iconSize, color);
    ctx.fillStyle = color;
    ctx.font = '26px sans-serif';
    ctx.fillText(label, chipX + 14 + iconSize + 10, chipY + h / 2 + 9);
    chipX += w + 14;
  });

  // 底部小程序码区
  const footY = cardY + cardH + 20;
  if (qrImg) {
    ctx.fillStyle = '#ffffff';
    roundRect(ctx, 56, footY + 20, 180, 180, 20);
    ctx.fill();
    ctx.drawImage(qrImg, 66, footY + 30, 160, 160);
  } else {
    ctx.fillStyle = '#ffffff';
    roundRect(ctx, 56, footY + 20, 180, 180, 20);
    ctx.fill();
    ctx.fillStyle = brand;
    ctx.font = '26px sans-serif';
    ctx.fillText('小程序码', 96, footY + 122);
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 36px sans-serif';
  ctx.fillText('长按识别 / 扫码', 266, footY + 104);
  ctx.fillText('查看我的主页', 266, footY + 156);
}

function createPersonalPoster(profile, codeDataUrl) {
  const data = profile || {};
  const key = [
    'personal',
    data.name,
    data.firm,
    data.phone,
    data.intro,
    (data.caseTypes || []).map((c) => [c.name, c.icon, c.color].join('/')).join(','),
    data.photo,
    codeDataUrl ? codeDataUrl.slice(-48) : 'noqr',
  ].join('|');
  if (cache[key]) return Promise.resolve(cache[key]);

  const canvas = createCanvas(POSTER_W, POSTER_H);
  const loadPhoto = loadImageSource(canvas, data.photo);
  const loadQr = codeDataUrl ? loadImageSource(canvas, codeDataUrl) : Promise.resolve(null);
  return Promise.all([loadPhoto, loadQr]).then(([photoImg, qrImg]) => {
    const ctx = canvas.getContext('2d');
    drawPersonal(ctx, photoImg, qrImg, data);
    return exportCanvas(canvas, fileNameFor(key), POSTER_W, POSTER_H).then((path) => remember(key, path));
  });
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

function drawDataUrlToFile(dataUrl, fileName) {
  return new Promise((resolve) => {
    const body = String(dataUrl || '');
    const mark = body.indexOf('base64,');
    if (mark < 0) {
      resolve('');
      return;
    }
    const filePath = `${wx.env.USER_DATA_PATH}/${fileName}`;
    wx.getFileSystemManager().writeFile({
      filePath,
      data: body.slice(mark + 7),
      encoding: 'base64',
      success: () => resolve(filePath),
      fail: () => resolve(''),
    });
  });
}

function loadImageSource(canvas, src) {
  if (src && src.indexOf('data:') === 0) {
    return drawDataUrlToFile(src, fileNameFor(src)).then((filePath) => loadImage(canvas, filePath));
  }
  return loadImage(canvas, src);
}



function routeOf(page) {
  return (page && page.route) || '';
}

function isClientPage(page) {
  return routeOf(page).indexOf('pages/client/') === 0;
}

function isCardPage(page) {
  return routeOf(page) === 'pages/lawyer/card/index';
}

/** 非名片页（如「我的」页）的分享按钮，统一走「邀请好友」。 */
function isInviteShare(page, res) {
  return routeOf(page) !== 'pages/lawyer/card/index' && !!res && res.from === 'button';
}

/** 微信朋友圈打开小程序时的单页模式，scene 1154。此模式下不能登录、不能跳转页面。 */
function isSinglePage() {
  try {
    const options = (wx.getEnterOptionsSync && wx.getEnterOptionsSync()) || (wx.getLaunchOptionsSync && wx.getLaunchOptionsSync()) || {};
    return options.scene === SINGLE_PAGE_SCENE;
  } catch (e) {
    return false;
  }
}

function appGlobal() {
  try {
    const app = typeof getApp === 'function' ? getApp() : null;
    return (app && app.globalData) || {};
  } catch (e) {
    return {};
  }
}

function httpImage(url) {
  return /^https?:\/\//.test(url || '') ? url : '';
}

function lawyerProfile(page) {
  const data = page && page.data;
  const cachedMe = wx.getStorageSync('me_lawyer');
  const candidates = [
    data && data.lawyer,
    data && data.form,
    data && data.home && data.home.lawyer,
    appGlobal().lawyer,
    cachedMe,
  ];
  let lawyer = {};
  for (let i = 0; i < candidates.length; i++) {
    if (candidates[i] && candidates[i].name) {
      lawyer = candidates[i];
      break;
    }
  }
  const photo = httpImage(data && data.photo) || httpImage(photoSrc(lawyer.photoUrl || ''));
  return {
    id: lawyer.id || '',
    name: lawyer.name || '个人主页',
    firm: lawyer.firm || '',
    phone: lawyer.phone || '',
    photo,
  };
}

/** 当前律师（登录身份）的 id，供律师侧页面分享时使用。 */
function currentLawyerId(page) {
  const data = (page && page.data) || {};
  const fromPage = (data.lawyer && data.lawyer.id) || (data.form && data.form.id) || (data.home && data.home.lawyer && data.home.lawyer.id);
  if (parseLawyerId(fromPage)) return fromPage;
  const me = wx.getStorageSync('me_lawyer');
  if (me && parseLawyerId(me.id)) return me.id;
  const cached = appGlobal().lawyer;
  if (cached && parseLawyerId(cached.id)) return cached.id;
  return '';
}

function lawyerHome(page, id) {
  const profile = lawyerProfile(page);
  return {
    kind: 'lawyer',
    profile,
    title: profile.name && profile.name !== '个人主页' ? `${profile.name}的个人主页` : '点开查看律师主页',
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

function inviteShare() {
  return {
    kind: 'boot',
    title: '邀请你使用律述通，制作专属获客名片',
    path: '/pages/boot/index',
  };
}

function cardLawyerId(page) {
  const data = page && page.data;
  const me = wx.getStorageSync('me_lawyer');
  return (data && data.lawyer && data.lawyer.id) || (me && me.id) || '';
}

function shareTarget(page, res) {
  if (isInviteShare(page, res)) return inviteShare();
  if (isClientPage(page)) {
    const id = viewLawyerId();
    return id ? lawyerHome(page, id) : bootShare();
  }
  if (isCardPage(page)) {
    const id = cardLawyerId(page);
    return id ? lawyerHome(page, id) : bootShare();
  }
  return bootShare();
}

/**
 * 朋友圈分享的目标：除律师主页外，所有页面都指向「当前律师主页」，
 * 这样好友在朋友圈单页模式下看到的都是律师个人主页。
 */
function timelineTarget(page) {
  let id = '';
  if (isClientPage(page)) id = viewLawyerId();
  else if (isCardPage(page)) id = cardLawyerId(page);
  else id = currentLawyerId(page);
  return id ? lawyerHome(page, id) : bootShare();
}

function withImage(share) {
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
    promise: withImage(share).catch(() => ({ title: share.title, path: share.path })),
  };
}

function timelineQuery(share) {
  if (share.kind !== 'lawyer') return 'tl=boot';
  const id = (share.path.split('lawyerId=')[1] || '').split('&')[0];
  return 'tl=home&lawyerId=' + id;
}

function onShareTimeline() {
  const share = timelineTarget(this);
  const query = timelineQuery(share);
  const base = { title: share.title, query };
  if (this.__shareImage) base.imageUrl = this.__shareImage;
  return {
    ...base,
    promise: withImage(share)
      .then((ready) => ({ title: ready.title, query, imageUrl: ready.imageUrl }))
      .catch(() => base),
  };
}

function redirectTimeline(page, options) {
  if (!options || !options.tl) return false;
  if (isSinglePage()) return false;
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

function showShareMenu(menus) {
  if (typeof wx.showShareMenu !== 'function') return;
  wx.showShareMenu({
    menus,
    success: () => {},
    fail: () => {},
  });
}

/**
 * options.timeline: 是否开启「分享到朋友圈」，默认开启（false 可关闭）。
 * options.singlePage: 该页面能否在朋友圈单页模式下直接使用（不依赖登录/跳转）。
 *   未开启时，单页模式下方只显示「前往小程序」引导，不执行页面自身的 onLoad/onShow。
 */
function withShare(config, options) {
  const opts = options || {};
  const timeline = opts.timeline !== false;
  const allowSinglePage = !!opts.singlePage;
  const prevShow = config.onShow;
  const prevLoad = config.onLoad;

  const data = config.data || {};
  if (!('singlePageBlocked' in data)) data.singlePageBlocked = false;
  if (!('singlePageLawyerId' in data)) data.singlePageLawyerId = '';
  config.data = data;

  config.onLoad = function (options2) {
    if (isSinglePage() && !allowSinglePage) {
      const opts = options2 || {};
      const lawyerId = parseLawyerId(opts.lawyerId) || parseLawyerId(opts.scene ? decodeURIComponent(opts.scene) : '');
      this.setData({ singlePageBlocked: true, singlePageLawyerId: lawyerId });
      return;
    }
    if (redirectTimeline(this, options2)) return;
    if (prevLoad) prevLoad.apply(this, arguments);
  };
  config.onShow = function () {
    showShareMenu(timeline ? ['shareAppMessage', 'shareTimeline'] : ['shareAppMessage']);
    if (this.data && this.data.singlePageBlocked) return;
    const share = shareTarget(this);
    posterFor(share.kind, share.profile)
      .then((path) => {
        this.__shareImage = path;
      })
      .catch(() => {});
    if (prevShow) prevShow.apply(this, arguments);
  };
  config.onShareAppMessage = onShareAppMessage;
  if (timeline) config.onShareTimeline = onShareTimeline;
  return config;
}

module.exports = { withShare, isSinglePage, posterFor, createPersonalPoster };
