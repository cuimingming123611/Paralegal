<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { api } from '@/api/http';
import type { DashboardData } from '@/api/types';
import { fmtTime, LAWYER_STATUS, LEAD_STATUS } from '@/utils/format';
import { useAuthStore } from '@/stores/auth';

const auth = useAuthStore();
const data = ref<DashboardData | null>(null);
const loading = ref(true);
const steps = ['案件类型配置', '律师注册审核', '客户提交线索', 'AI 追问采集', 'AI 分析建议', '律师跟进转化'];

onMounted(async () => {
  try {
    data.value = await api.get<DashboardData>('/dashboard');
  } finally {
    loading.value = false;
  }
});
</script>

<template>
  <div v-loading="loading">
    <template v-if="data">
      <div class="stat-grid">
        <div class="stat-card brand">
          <div class="v">{{ data.stats.lawyerTotal }}</div>
          <div class="k">注册律师</div>
          <div class="trend">待审核 {{ data.stats.lawyerPending }} 人</div>
        </div>
        <div class="stat-card accent">
          <div class="v">{{ data.stats.leadTotal }}</div>
          <div class="k">线索总数</div>
          <div class="trend">待处理 {{ data.stats.leadSubmitted }} 条</div>
        </div>
        <div class="stat-card">
          <div class="v">{{ data.stats.caseTotal }}</div>
          <div class="k">案件类型</div>
          <div class="trend" style="color: var(--green)">已启用 {{ data.stats.caseEnabled }} 类</div>
        </div>
        <div class="stat-card">
          <div class="v">{{ data.stats.modelEnabled }}</div>
          <div class="k">启用模型</div>
          <div class="trend muted">供智能体调用</div>
        </div>
      </div>

      <div class="card">
        <div class="card-title">业务闭环流程</div>
        <div class="flow">
          <template v-for="(s, i) in steps" :key="s">
            <span class="flow-step">{{ s }}</span>
            <el-icon v-if="i < steps.length - 1" class="muted"><ArrowRight /></el-icon>
          </template>
        </div>
      </div>

      <div class="two-col" style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px">
        <div class="card">
          <div class="card-title">最近注册律师</div>
          <el-table :data="data.recentLawyers" size="small">
            <el-table-column prop="name" label="姓名" />
            <el-table-column prop="firm" label="律所" show-overflow-tooltip />
            <el-table-column label="注册时间" width="140">
              <template #default="{ row }">{{ fmtTime(row.createdAt) }}</template>
            </el-table-column>
            <el-table-column label="状态" width="90">
              <template #default="{ row }">
                <el-tag :type="LAWYER_STATUS[row.status as keyof typeof LAWYER_STATUS].type" size="small">{{ LAWYER_STATUS[row.status as keyof typeof LAWYER_STATUS].name }}</el-tag>
              </template>
            </el-table-column>
          </el-table>
          <div v-if="auth.can('superadmin', 'operator')" style="margin-top: 10px; text-align: right">
            <router-link :to="{ name: 'lawyers' }"><el-button link type="primary">查看全部</el-button></router-link>
          </div>
        </div>
        <div class="card">
          <div class="card-title">最近线索</div>
          <el-table :data="data.recentLeads" size="small">
            <el-table-column label="客户">
              <template #default="{ row }"><span v-if="row.unread" class="unread-dot" />{{ row.name }}</template>
            </el-table-column>
            <el-table-column prop="caseName" label="案件类型" />
            <el-table-column label="提交时间" width="140">
              <template #default="{ row }">{{ fmtTime(row.submittedAt) }}</template>
            </el-table-column>
            <el-table-column label="状态" width="90">
              <template #default="{ row }">
                <el-tag :type="LEAD_STATUS[row.status as keyof typeof LEAD_STATUS].type" size="small">{{ LEAD_STATUS[row.status as keyof typeof LEAD_STATUS].name }}</el-tag>
              </template>
            </el-table-column>
          </el-table>
          <div style="margin-top: 10px; text-align: right">
            <router-link :to="{ name: 'leads' }"><el-button link type="primary">查看全部</el-button></router-link>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.stat-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin-bottom: 16px; }
.stat-card { background: #fff; border-radius: var(--radius); box-shadow: var(--shadow); padding: 18px 20px; }
.stat-card .v { font-size: 28px; font-weight: 800; color: var(--ink); }
.stat-card .k { color: var(--ink-3); font-size: 13px; }
.stat-card .trend { font-size: 12px; margin-top: 6px; color: var(--amber); }
.stat-card.brand { background: linear-gradient(135deg, #1d3a6e, #2a4d8f); }
.stat-card.accent { background: linear-gradient(135deg, #1d7a4f, #2b9a66); }
.stat-card.brand .v, .stat-card.accent .v, .stat-card.brand .k, .stat-card.accent .k, .stat-card.brand .trend, .stat-card.accent .trend { color: #fff; }
.stat-card.brand .k, .stat-card.accent .k, .stat-card.brand .trend, .stat-card.accent .trend { opacity: 0.85; }
.flow { display: flex; gap: 12px; align-items: center; flex-wrap: wrap; font-size: 13px; }
.flow-step { background: var(--brand-soft); color: var(--brand); padding: 6px 14px; border-radius: 8px; font-weight: 600; }
@media (max-width: 980px) { .stat-grid { grid-template-columns: repeat(2, 1fr); } }
</style>
