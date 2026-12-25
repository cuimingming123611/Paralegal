const { intake } = require('../../../utils/session');
const { postSse } = require('../../../utils/sse');
const { withShare } = require('../../../utils/share');
const voice = require('../../../utils/voice');

Page(withShare({
  data: { history: [], question: '', draft: '', thinking: false, round: 1, maxRounds: 3, error: '', keyboardHeight: 0, anchor: '', speech: '' },
  onLoad() {
    const data = intake();
    if (!data.caseTypeId) {
      wx.navigateBack();
      return;
    }
    this.setData({ history: data.followupQA || [] });
    this._onKeyboard = (res) => this.onKeyboard({ detail: res || {} });
    wx.onKeyboardHeightChange(this._onKeyboard);
    this.ask();
  },
  onUnload() {
    if (this._onKeyboard) wx.offKeyboardHeightChange(this._onKeyboard);
    voice.cancel();
    this.stop();
  },
  stop() {
    if (this.task) {
      this.task.abort();
      this.task = null;
    }
  },
  ask() {
    const data = intake();
    this.stop();
    this.setData({ thinking: true, question: '', error: '' });
    let text = '';
    this.task = postSse(
      '/mp/ai/followup',
      {
        caseTypeId: data.caseTypeId,
        formAnswers: data.formAnswers,
        description: data.description,
        followupQA: data.followupQA,
      },
      {
        onDelta: (t) => {
          text += t;
          this.setData({ question: text, thinking: false });
        },
        onDone: (d) => {
          this.task = null;
          this.setData({ thinking: false, round: d.round || this.data.round, maxRounds: d.maxRounds || this.data.maxRounds });
          if (d.end || !d.question) this.finish();
          else this.setData({ question: d.question });
          this.stickBottom();
        },
        onError: (m) => {
          this.task = null;
          this.setData({ thinking: false, error: m });
        },
      },
    );
  },
  onDraft(e) {
    if (this.data.speech) return;
    this.setData({ draft: e.detail.value });
  },
  onVoiceStart() {
    if (this.data.speech) return;
    const base = this.data.draft || '';
    voice.hold({
      onPartial: (text) => this.setData({ draft: voice.appendSpeech(base, text) }),
      onFinal: (text) => this.setData({ draft: voice.appendSpeech(base, text) }),
      onPhase: (speech) => this.setData({ speech }),
    });
  },
  onVoiceEnd() {
    voice.release();
  },
  onFocus() {
    this.stickBottom();
  },
  onInputBlur() {
    this.blurAt = Date.now();
    if (this.data.keyboardHeight) this.setData({ keyboardHeight: 0 });
  },
  onKeyboard(e) {
    const height = (e.detail && e.detail.height) || 0;
    if (height > 0 && Date.now() - (this.blurAt || 0) < 400) return;
    if (height === this.data.keyboardHeight) return;
    this.setData({ keyboardHeight: height });
    if (height) this.stickBottom();
  },
  stickBottom() {
    this.setData({ anchor: '' }, () => this.setData({ anchor: 'chat-end' }));
  },
  send() {
    voice.cancel();
    this.setData({ speech: '' });
    this.reply(this.data.draft.trim());
  },
  skip() {
    voice.cancel();
    this.setData({ speech: '' });
    this.reply('（跳过）');
  },
  reply(answer) {
    if (!answer || this.data.thinking || !this.data.question) return;
    const data = intake();
    data.followupQA = data.followupQA.concat([{ question: this.data.question, answer }]);
    this.setData({ history: data.followupQA, draft: '', question: '' });
    this.stickBottom();
    this.ask();
  },
  finish() {
    this.stop();
    wx.redirectTo({ url: '/pages/client/summary/index' });
  },
}));
