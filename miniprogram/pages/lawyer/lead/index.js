const { request } = require('../../../utils/request');
const { fmtTime } = require('../../../utils/session');
const attachment = require('../../../utils/attachment');

const { withShare } = require('../../../utils/share');
Page(withShare({
  data: {
    lead: null,
    s: { timeline: [], evidence: [] },
    tab: 'summary',
    time: '',
    waiting: false,
    analyzing: false,
    canRetry: false,
    analysisError: '',
  },
  onLoad(q) {
    this.id = q.id;
    this.alive = true;
    this.load(false);
  },
  onUnload() {
    this.alive = false;
    this.stopPoll();
  },
  async load(quiet) {
    let lead;
    try {
      lead = await request({ url: '/mp/lawyer/leads/' + this.id, toast: false });
    } catch (e) {
      if (!quiet && this.alive) wx.showToast({ title: e.message || '加载失败', icon: 'none' });
      return;
    }
    if (!this.alive) return;
    const s = summaryOf(lead.summary);
    const ready = !!(s.conclusion && s.advice);
    const waiting = !ready && (lead.analysisStatus === 'pending' || lead.analysisStatus === 'running');
    this.setData({
      lead: { ...lead, answers: attachment.normalizeAnswers(lead.formAnswers) },
      s,
      time: fmtTime(lead.submittedAt),
      waiting,
      canRetry: !ready && !waiting && !this.filling,
      analysisError: ready || waiting ? '' : lead.analysisError || '整理未完成，请重新整理',
    });
    if (waiting) this.startPoll();
    else this.stopPoll();
  },
  startPoll() {
    if (this.poll) return;
    this.poll = setInterval(() => this.load(true), 4000);
  },
  stopPoll() {
    if (!this.poll) return;
    clearInterval(this.poll);
    this.poll = null;
  },
  async fillAnalysis() {
    if (this.filling || !this.data.canRetry) return;
    this.filling = true;
    this.stopPoll();
    this.setData({ analyzing: true, canRetry: false, analysisError: '' });
    try {
      const saved = await request({
        url: '/mp/lawyer/leads/' + this.id + '/analysis',
        method: 'POST',
        timeout: 120000,
        toast: false,
      });
      if (!this.alive) return;
      this.setData({
        analyzing: false,
        waiting: false,
        canRetry: false,
        analysisError: '',
        s: { ...this.data.s, conclusion: saved.conclusion || '', advice: saved.advice || '' },
      });
    } catch (e) {
      if (!this.alive) return;
      this.setData({ analyzing: false, canRetry: true, analysisError: e.message || '整理未完成，请重试' });
    } finally {
      this.filling = false;
    }
  },
  setTab(e) {
    this.setData({ tab: e.currentTarget.dataset.tab });
  },
  openAnswerFile(e) {
    const { aidx, fidx } = e.currentTarget.dataset;
    const answer = this.data.lead && this.data.lead.answers && this.data.lead.answers[aidx];
    if (!answer) return;
    const file = answer.files[fidx];
    attachment.openFile(file, answer.images);
  },
  call() {
    wx.makePhoneCall({ phoneNumber: this.data.lead.phone });
  },
  copy() {
    wx.setClipboardData({ data: this.data.lead.phone });
  },
  async mark() {
    await this.setStatus('processed');
  },
  async reopen() {
    await this.setStatus('submitted');
  },
  async setStatus(status) {
    await request({ url: '/mp/lawyer/leads/' + this.id + '/status', method: 'PATCH', data: { status } });
    this.load();
  },
}));

function summaryOf(raw) {
  let summary = raw || {};
  if (typeof summary === 'string') {
    try {
      summary = JSON.parse(summary);
    } catch (e) {
      summary = {};
    }
  }
  summary.timeline = summary.timeline || [];
  summary.evidence = Array.isArray(summary.evidence) ? summary.evidence : summary.evidence ? [summary.evidence] : [];
  return summary;
}