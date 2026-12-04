import { listLawyerLeads, updateLeadStatus } from '../../../../services/intake';
import type { LawyerLead } from '../../../../services/intake-contract';

function msg(e: unknown) {
  return e instanceof Error ? e.message : '线索读取失败';
}

Page({
  data: { loading: true, error: '', leads: [] as LawyerLead[] },
  onShow() {
    void this.load();
  },
  async load() {
    this.setData({ loading: true, error: '' });
    try {
      this.setData({ leads: await listLawyerLeads() });
    } catch (e) {
      this.setData({ error: msg(e) });
    } finally {
      this.setData({ loading: false });
    }
  },
  async changeStatus(e: WechatMiniprogram.TouchEvent) {
    const leadId = e.currentTarget.dataset.leadId as string;
    const status = e.currentTarget.dataset.status as 'new' | 'following' | 'closed';
    if (!leadId || !status) return;
    try {
      await updateLeadStatus(leadId, status);
      await this.load();
    } catch (error) {
      this.setData({ error: msg(error) });
    }
  },
});