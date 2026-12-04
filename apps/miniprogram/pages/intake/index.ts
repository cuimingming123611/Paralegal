import { createIntakeDraft, getFollowUp, saveIntakeDraft, submitIntake, summarizeIntake } from '../../services/intake';
import { decodeRouteParam, missingRequiredFieldLabels } from '../../services/intake-contract';
import type { IntakeDraft } from '../../services/intake-contract';

function msg(e: unknown) { return e instanceof Error ? e.message : '操作失败，请稍后重试'; }
Page({
  data: {
    loading: true,
    submitting: false,
    error: '',
    entryCode: '',
    caseType: '',
    draft: null as IntakeDraft | null,
    answers: {} as Record<string, string>,
    clientName: '',
    contactPhone: '',
    aiQuestion: '',
    aiAnswer: '',
    summary: null as null | { facts: string; timeline: string; disputedPoints: string; missingInformation: string[] },
    aiStatus: '',
  },
  onLoad(options: Record<string, string | undefined>) {
    const entryCode = decodeRouteParam(options.entryCode);
    const caseType = decodeRouteParam(options.caseType);
    this.setData({ entryCode, caseType });
    if (!entryCode || !caseType) { this.setData({ loading: false, error: '咨询入口参数不完整' }); return; }
    void this.init(entryCode, caseType);
  },
  async init(entryCode: string, caseType: string) {
    try { this.setData({ draft: await createIntakeDraft(entryCode, caseType) }); }
    catch (e) { this.setData({ error: msg(e) }); }
    finally { this.setData({ loading: false }); }
  },
  onAnswer(e: WechatMiniprogram.Input) {
    const id = e.currentTarget.dataset.field as string;
    this.setData({ [`answers.${id}`]: e.detail.value, error: '' });
  },
  onField(e: WechatMiniprogram.Input) {
    const field = e.currentTarget.dataset.field as string;
    this.setData({ [field]: e.detail.value, error: '' });
  },
  onAiAnswer(e: WechatMiniprogram.Input) { this.setData({ aiAnswer: e.detail.value }); },
  async askAi() {
    if (!this.data.draft) return;
    try { const r = await getFollowUp(this.data.draft.draftId); this.setData({ aiQuestion: r.question }); }
    catch (e) { this.setData({ error: msg(e) }); }
  },
  async makeSummary() {
    if (!this.data.draft) return null;
    try { const r = await summarizeIntake(this.data.draft.draftId); this.setData({ summary: r.summary, aiStatus: r.aiStatus }); return r.summary; }
    catch (e) { this.setData({ error: msg(e) }); return null; }
  },
  async submit() {
    if (!this.data.draft || this.data.submitting) return;
    if (!this.data.clientName.trim() || !this.data.contactPhone.trim()) { this.setData({ error: '请填写称呼和联系电话' }); return; }
    const missingFields = missingRequiredFieldLabels(this.data.draft.fields, this.data.answers);
    if (missingFields.length) { this.setData({ error: `请填写：${missingFields.join('、')}` }); return; }
    this.setData({ submitting: true, error: '' });
    try {
      const answers = { ...this.data.answers, ...(this.data.aiAnswer.trim() ? { aiFollowUpAnswer: this.data.aiAnswer.trim() } : {}) };
      await saveIntakeDraft(this.data.draft.draftId, answers);
      await this.makeSummary();
      await submitIntake(this.data.draft.draftId, this.data.clientName, this.data.contactPhone);
      wx.showModal({ title: '提交成功', content: '律师会查看你整理的信息。', showCancel: false, success: () => wx.navigateBack() });
    } catch (e) { this.setData({ error: msg(e) }); }
    finally { this.setData({ submitting: false }); }
  },
});