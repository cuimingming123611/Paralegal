const { request } = require('../../../utils/request');
const { fmtTime } = require('../../../utils/session');
const attachment = require('../../../utils/attachment');

const { withShare } = require('../../../utils/share');
Page(withShare({
  data: { lead: null, s: { timeline: [], evidence: [] }, answers: [], tab: 'summary', time: '' },
  onLoad(q) {
    this.id = q.id;
    this.load();
  },
  async load() {
    const lead = await request({ url: '/mp/client/leads/' + this.id });
    const s = lead.summary || {};
    s.timeline = s.timeline || [];
    s.evidence = Array.isArray(s.evidence) ? s.evidence : s.evidence ? [s.evidence] : [];
    this.setData({ lead, answers: attachment.normalizeAnswers(lead.formAnswers), s, time: fmtTime(lead.submittedAt) });
  },
  setTab(e) {
    this.setData({ tab: e.currentTarget.dataset.tab });
  },
  openAnswerFile(e) {
    const { aidx, fidx } = e.currentTarget.dataset;
    const answer = this.data.answers && this.data.answers[aidx];
    if (!answer) return;
    attachment.openFile(answer.files[fidx], answer.images);
  },
}));