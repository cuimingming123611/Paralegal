const { intake } = require('../../../utils/session');
const { withShare } = require('../../../utils/share');
const voice = require('../../../utils/voice');

Page(withShare({
  data: { guide: '', description: '', speech: '' },
  onLoad() {
    const data = intake();
    this.setData({ guide: data.guide || '', description: data.description || '' });
  },
  onUnload() {
    voice.cancel();
  },
  onInput(e) {
    if (this.data.speech) return;
    this.setData({ description: e.detail.value });
  },
  onVoiceStart() {
    if (this.data.speech) return;
    const base = this.data.description || '';
    voice.hold({
      onPartial: (text) => this.setData({ description: voice.appendSpeech(base, text) }),
      onFinal: (text) => this.setData({ description: voice.appendSpeech(base, text) }),
      onPhase: (speech) => this.setData({ speech }),
    });
  },
  onVoiceEnd() {
    voice.release();
  },
  next() {
    voice.cancel();
    const description = this.data.description.trim();
    this.setData({ speech: '' });
    if (!description) {
      wx.showToast({ title: '请先描述情况', icon: 'none' });
      return;
    }
    intake().description = description;
    wx.navigateTo({ url: '/pages/client/chat/index' });
  },
}));
