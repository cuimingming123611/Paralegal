import { defineStore } from 'pinia';
import { ref } from 'vue';
import { api } from '@/api/http';
import type { DashboardData } from '@/api/types';

/** 侧边栏红点数量：待审核律师、待处理线索 */
export const useBadgeStore = defineStore('badges', () => {
  const pendingLawyers = ref(0);
  const pendingLeads = ref(0);

  async function refresh() {
    try {
      const d = await api.get<DashboardData>('/dashboard');
      pendingLawyers.value = d.stats.lawyerPending;
      pendingLeads.value = d.stats.leadSubmitted;
    } catch {
      /* 红点刷新失败不打断页面 */
    }
  }

  return { pendingLawyers, pendingLeads, refresh };
});
