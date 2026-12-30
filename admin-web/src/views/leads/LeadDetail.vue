<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { ElMessage } from 'element-plus';
import { api } from '@/api/http';
import { apiAssetUrl } from '@/api/http';
import type { LeadDetail, LeadFormAnswer, LeadAttachmentFile, LeadStatus, LeadSummary } from '@/api/types';
import { confirmAction } from '@/utils/confirm';
import { fmtFileSize, fmtTime, LEAD_STATUS } from '@/utils/format';
import { useAuthStore } from '@/stores/auth';

const props = defineProps<{ leadId: string | null }>();
const emit = defineEmits<{ close: []; changed: [] }>();

const auth = useAuthStore();
const canEdit = auth.can('superadmin', 'operator');
const lead = ref<LeadDetail | null>(null);
const loading = ref(false);

watch(
  () => props.leadId,
  async (id) => {
    lead.value = null;
    if (!id) return;
    loading.value = true;
    try {
      lead.value = await api.get<LeadDetail>(`/leads/${id}`);
      emit('changed');
    } finally {
      loading.value = false;
    }
  },
);

const s = computed(() => lead.value?.summary ?? {});
const evidence = computed(() => {
  const e = s.value.evidence;
  if (!e) return [];
  return Array.isArray(e) ? e : [e];
});

function imageUrls(answer: LeadFormAnswer): string[] {
  return (answer.files || []).filter((x) => x.isImage && x.url).map((x) => apiAssetUrl(x.url));
}

function fileUrl(file: LeadAttachmentFile): string {
  return apiAssetUrl(file.url);
}

function fileDownloadUrl(file: LeadAttachmentFile): string {
  return apiAssetUrl(file.downloadUrl || file.url);
}

const regenerating = ref(false);
async function regenerate() {
  if (!lead.value) return;
  const ok = await confirmAction(
    lead.value.summary?.one_line
      ? '将保留现有案情摘要，用当前智能体配置重新生成 AI 分析结论与处理建议并覆盖原内容，约需 30-60 秒。'
      : '将生成 AI 案情摘要、分析结论与处理建议，约需 30-90 秒。',
    '重新生成 AI 分析',
    false,
  );
  if (!ok) return;
  regenerating.value = true;
  try {
    const res = await api.post<{ summary: LeadSummary }>(`/leads/${lead.value.id}/regenerate`, undefined, { timeout: 180_000 });
    lead.value.summary = res.summary;
    ElMessage.success('AI 分析已更新');
  } finally {
    regenerating.value = false;
  }
}

async function setStatus(status: LeadStatus) {
  if (!lead.value) return;
  await api.patch(`/leads/${lead.value.id}/status`, { status });
  lead.value.status = status;
  ElMessage.success(status === 'processed' ? '已标记处理' : '已重新打开');
  emit('changed');
}
</script>

<template>
  <el-drawer :model-value="!!leadId" size="min(1100px, 92vw)" :title="lead ? `线索详情 · ${lead.name}（${lead.leadNo}）` : '线索详情'" @close="emit('close')">
    <div v-loading="loading" class="detail-grid two-col">
      <template v-if="lead">
        <div>
          <div class="card">
            <div class="card-title">客户信息</div>
            <div class="kv-row"><div class="kv-k">客户</div><div class="kv-v"><b>{{ lead.name }}</b></div></div>
            <div class="kv-row"><div class="kv-k">电话</div><div class="kv-v">{{ lead.phone }}</div></div>
            <div class="kv-row"><div class="kv-k">案件类型</div><div class="kv-v">{{ lead.caseName || '—' }}</div></div>
            <div class="kv-row"><div class="kv-k">来源渠道</div><div class="kv-v">{{ lead.channel || '—' }}{{ lead.source === 'manual' ? '（手动录入）' : '' }}</div></div>
            <div class="kv-row"><div class="kv-k">归属律师</div><div class="kv-v">{{ lead.lawyer ? `${lead.lawyer.name}（${lead.lawyer.firm || '—'}）` : '未分配' }}</div></div>
            <div class="kv-row"><div class="kv-k">提交时间</div><div class="kv-v">{{ fmtTime(lead.submittedAt) }}</div></div>
            <div class="kv-row"><div class="kv-k">状态</div><div class="kv-v"><el-tag :type="LEAD_STATUS[lead.status].type" size="small">{{ LEAD_STATUS[lead.status].name }}</el-tag><span v-if="lead.processedAt" class="muted" style="margin-left: 8px">{{ fmtTime(lead.processedAt) }} 处理</span></div></div>
          </div>
          <div v-if="lead.description" class="card">
            <div class="card-title">案情描述</div>
            <div style="white-space: pre-line">{{ lead.description }}</div>
          </div>
          <div class="card">
            <div class="card-title">用户填写的表单信息</div>
            <div v-for="f in lead.formAnswers" :key="f.label" class="kv-row">
              <div class="kv-k">{{ f.label }}</div>
              <div class="kv-v">
                <template v-if="f.files?.length">
                  <div v-if="f.files.some((x) => x.isImage)" class="file-grid">
                    <template v-for="x in f.files.filter((x) => x.isImage)" :key="x.id">
                      <el-image
                        v-if="x.url"
                        :src="fileUrl(x)"
                        :preview-src-list="imageUrls(f)"
                        :initial-index="imageUrls(f).indexOf(fileUrl(x))"
                        fit="cover"
                        class="file-thumb"
                        preview-teleported
                      />
                      <div v-else class="file-chip">{{ x.name }}（无权限查看）</div>
                    </template>
                  </div>
                  <div class="file-list">
                    <template v-for="x in f.files.filter((x) => !x.isImage)" :key="x.id">
                      <a v-if="x.url" :href="fileUrl(x)" target="_blank" rel="noopener" class="file-chip">
                        <el-icon><Document /></el-icon>{{ x.name }}<span class="muted">{{ fmtFileSize(x.size) }}</span>
                      </a>
                      <span v-else class="file-chip muted">{{ x.name }}（无权限查看）</span>
                      <a v-if="x.downloadUrl" :href="fileDownloadUrl(x)" class="file-action">下载</a>
                    </template>
                  </div>
                </template>
                <template v-else>{{ f.value }}</template>
              </div>
            </div>
            <div v-if="!lead.formAnswers.length" class="muted">（暂无）</div>
          </div>
          <div class="card">
            <div class="card-title"><el-icon><ChatDotRound /></el-icon>AI 追问与用户回复</div>
            <template v-for="(q, i) in lead.followupQA" :key="i">
              <div class="msg ai"><div class="bubble"><b class="tag">AI 追问</b><br />{{ q.question }}</div></div>
              <div class="msg user"><div class="bubble">{{ q.answer }}</div></div>
            </template>
            <div v-if="!lead.followupQA.length" class="muted">（暂无）</div>
          </div>
          <div class="card">
            <div class="card-title"><el-icon><ChatLineRound /></el-icon>原始对话记录</div>
            <div v-for="(t, i) in lead.transcript" :key="i" class="msg" :class="t.role === 'user' ? 'user' : 'ai'"><div class="bubble">{{ t.text }}</div></div>
            <div v-if="!lead.transcript.length" class="muted">（暂无）</div>
          </div>
        </div>

        <div>
          <div class="card">
            <div class="card-title"><el-icon><Document /></el-icon>AI 案情摘要</div>
            <template v-if="lead.summary">
              <div class="sb"><div class="sb-title">一句话案情</div><div>{{ s.one_line || '—' }}</div></div>
              <div class="sb">
                <div class="sb-title">关键时间线</div>
                <el-timeline v-if="s.timeline?.length" style="padding-left: 2px; margin-top: 8px">
                  <el-timeline-item v-for="(t, i) in s.timeline" :key="i">{{ t }}</el-timeline-item>
                </el-timeline>
                <div v-else>—</div>
              </div>
              <div class="sb"><div class="sb-title">主要争议</div><div>{{ s.dispute || '—' }}</div></div>
              <div class="sb"><div class="sb-title">客户诉求</div><div>{{ s.demand || '—' }}</div></div>
              <div class="sb"><div class="sb-title">已有证据</div><div v-if="evidence.length"><div v-for="e in evidence" :key="e">· {{ e }}</div></div><div v-else>—</div></div>
              <div class="sb amber"><div class="sb-title">待核实信息</div><div>{{ s.missing || '（暂无）' }}</div></div>
            </template>
            <div v-else class="muted">该线索暂无 AI 摘要（手动录入的线索不经过 AI 分析）</div>
          </div>
          <div class="card">
            <div class="card-title" style="color: var(--brand)"><el-icon><TrendCharts /></el-icon>AI 分析结论</div>
            <div style="white-space: pre-line">{{ s.conclusion || '（暂无）' }}</div>
          </div>
          <div class="card">
            <div class="card-title" style="color: var(--green)"><el-icon><Opportunity /></el-icon>AI 处理建议</div>
            <div style="white-space: pre-line">{{ s.advice || '（暂无）' }}</div>
          </div>
        </div>
      </template>
    </div>
    <template v-if="lead && canEdit" #footer>
      <el-button v-if="lead.caseTypeId" icon="MagicStick" :loading="regenerating" @click="regenerate">{{ regenerating ? 'AI 生成中…' : '重新生成 AI 分析' }}</el-button>
      <el-button v-if="lead.status === 'submitted'" type="success" icon="Check" @click="setStatus('processed')">标记已处理</el-button>
      <el-button v-else @click="setStatus('submitted')">重新打开</el-button>
    </template>
  </el-drawer>
</template>

<style scoped>
.detail-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; align-items: start; min-height: 200px; }
.card { background: #f8fafc; box-shadow: none; border: 1px solid var(--line); }
.sb { padding: 10px 0; border-bottom: 1px dashed var(--line); }
.sb:last-child { border-bottom: none; }
.sb-title { font-weight: 600; font-size: 13px; color: var(--brand); margin-bottom: 4px; }
.sb.amber .sb-title { color: var(--amber); }
.msg { display: flex; margin: 8px 0; }
.msg.user { justify-content: flex-end; }
.bubble { max-width: 80%; padding: 8px 12px; border-radius: 10px; font-size: 13px; line-height: 1.6; background: #fff; border: 1px solid var(--line); }
.msg.user .bubble { background: var(--brand); color: #fff; border-color: var(--brand); }
.tag { font-size: 11px; color: var(--brand); }
.file-grid { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 8px; }
.file-thumb { width: 88px; height: 88px; border-radius: 8px; border: 1px solid var(--line); }
.file-list { display: flex; flex-direction: column; gap: 6px; }
.file-chip { display: inline-flex; align-items: center; gap: 6px; padding: 4px 8px; border: 1px solid var(--line); border-radius: 6px; background: #fff; color: var(--ink); text-decoration: none; word-break: break-all; }
.file-chip .muted { font-size: 12px; }
.file-action { font-size: 12px; color: var(--brand); align-self: flex-start; }
</style>
