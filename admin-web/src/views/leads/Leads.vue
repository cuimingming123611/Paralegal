<script setup lang="ts">
import { onMounted, reactive, ref, watch } from 'vue';
import { ElMessage, type FormInstance, type FormRules } from 'element-plus';
import { api } from '@/api/http';
import type { CaseType, Lawyer, LeadListItem, LeadStatus, Paged } from '@/api/types';
import { fmtTime, LEAD_CHANNELS, LEAD_STATUS } from '@/utils/format';
import { useAuthStore } from '@/stores/auth';
import { useBadgeStore } from '@/stores/badges';
import LeadDetail from './LeadDetail.vue';

type Counts = Record<'all' | LeadStatus, number>;

const auth = useAuthStore();
const badges = useBadgeStore();
const canEdit = auth.can('superadmin', 'operator');
const query = reactive({ status: '' as '' | LeadStatus, keyword: '', page: 1, pageSize: 20 });
const list = ref<Paged<LeadListItem, Counts>>({ items: [], total: 0, counts: { all: 0, submitted: 0, processed: 0 } });
const loading = ref(false);
const currentId = ref<string | null>(null);

const filters: { key: '' | LeadStatus; label: string; count: keyof Counts }[] = [
  { key: '', label: '全部', count: 'all' },
  { key: 'submitted', label: '待处理', count: 'submitted' },
  { key: 'processed', label: '已处理', count: 'processed' },
];

async function load() {
  loading.value = true;
  try {
    list.value = await api.get('/leads', { ...query, status: query.status || undefined, keyword: query.keyword || undefined });
  } finally {
    loading.value = false;
  }
}

let timer: ReturnType<typeof setTimeout>;
watch(() => query.keyword, () => {
  clearTimeout(timer);
  timer = setTimeout(() => { query.page = 1; load(); }, 300);
});
watch(() => [query.status, query.page], load);
onMounted(load);

function onChanged() {
  load();
  badges.refresh();
}

async function setStatus(row: LeadListItem, status: LeadStatus) {
  await api.patch(`/leads/${row.id}/status`, { status });
  ElMessage.success(status === 'processed' ? '已标记处理' : '已重新打开');
  onChanged();
}

const dialog = reactive({ visible: false, saving: false });
const formRef = ref<FormInstance>();
const caseTypes = ref<CaseType[]>([]);
const lawyers = ref<Lawyer[]>([]);
const blank = () => ({ name: '', phone: '', caseTypeId: '', channel: '线下', lawyerId: '', description: '' });
const form = ref(blank());
const rules: FormRules = {
  name: [{ required: true, message: '请输入客户称呼', trigger: 'blur' }],
  phone: [
    { required: true, message: '请输入联系电话', trigger: 'blur' },
    { pattern: /^1\d{10}$/, message: '请输入 11 位手机号', trigger: 'blur' },
  ],
  caseTypeId: [{ required: true, message: '请选择案件类型', trigger: 'change' }],
};

async function openForm() {
  form.value = blank();
  dialog.visible = true;
  const [ct, lw] = await Promise.all([
    api.get<CaseType[]>('/case-types'),
    api.get<Paged<Lawyer, unknown>>('/lawyers', { status: 'approved', pageSize: 100 }),
  ]);
  caseTypes.value = ct;
  lawyers.value = lw.items;
}

async function save() {
  if (!(await formRef.value?.validate().catch(() => false))) return;
  dialog.saving = true;
  try {
    await api.post('/leads', { ...form.value, lawyerId: form.value.lawyerId || undefined });
    ElMessage.success('已录入线索');
    dialog.visible = false;
    onChanged();
  } finally {
    dialog.saving = false;
  }
}
</script>

<template>
  <div>
    <div class="page-head">
      <div>
        <div class="page-title">线索管理</div>
        <div class="page-desc">记录客户线索、表单回复、对话内容与 AI 总结分析</div>
      </div>
      <el-button v-if="canEdit" icon="Plus" @click="openForm">手动录入线索</el-button>
    </div>

    <div class="toolbar">
      <el-radio-group v-model="query.status" @change="query.page = 1">
        <el-radio-button v-for="f in filters" :key="f.key" :value="f.key">{{ f.label }}（{{ list.counts[f.count] }}）</el-radio-button>
      </el-radio-group>
      <div class="spacer" />
      <el-input v-model="query.keyword" placeholder="搜索客户 / 电话 / 渠道 / 编号" prefix-icon="Search" clearable style="width: 280px" />
    </div>

    <div class="card" style="padding: 0">
      <el-table v-loading="loading" :data="list.items" @row-dblclick="(r: LeadListItem) => (currentId = r.id)">
        <el-table-column label="客户" width="120">
          <template #default="{ row }"><span v-if="row.unread" class="unread-dot" /><b>{{ row.name }}</b></template>
        </el-table-column>
        <el-table-column prop="phone" label="电话" width="125" />
        <el-table-column label="案件类型" width="110"><template #default="{ row }">{{ row.caseName || '—' }}</template></el-table-column>
        <el-table-column prop="channel" label="来源渠道" width="95" />
        <el-table-column label="归属律师" width="100"><template #default="{ row }">{{ row.lawyer?.name ?? '—' }}</template></el-table-column>
        <el-table-column prop="oneLine" label="案情一句话" min-width="220" show-overflow-tooltip />
        <el-table-column label="提交时间" width="140"><template #default="{ row }">{{ fmtTime(row.submittedAt) }}</template></el-table-column>
        <el-table-column label="状态" width="85">
          <template #default="{ row }">
            <el-tag :type="LEAD_STATUS[row.status as LeadStatus].type" size="small">{{ LEAD_STATUS[row.status as LeadStatus].name }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" :width="canEdit ? 200 : 90" fixed="right">
          <template #default="{ row }">
            <el-button size="small" type="primary" @click="currentId = row.id">详情</el-button>
            <template v-if="canEdit">
              <el-button v-if="row.status === 'submitted'" size="small" type="success" plain @click="setStatus(row as LeadListItem, 'processed')">标记已处理</el-button>
              <el-button v-else size="small" @click="setStatus(row as LeadListItem, 'submitted')">重新打开</el-button>
            </template>
          </template>
        </el-table-column>
      </el-table>
      <div style="padding: 12px 16px; display: flex; justify-content: flex-end">
        <el-pagination v-model:current-page="query.page" :page-size="query.pageSize" :total="list.total" layout="total, prev, pager, next" />
      </div>
    </div>

    <LeadDetail :lead-id="currentId" @close="currentId = null" @changed="onChanged" />

    <el-dialog v-model="dialog.visible" title="手动录入线索" width="560px" :close-on-click-modal="false">
      <el-form ref="formRef" :model="form" :rules="rules" label-position="top">
        <el-row :gutter="16">
          <el-col :span="12"><el-form-item label="客户称呼" prop="name"><el-input v-model="form.name" placeholder="如：王先生" maxlength="20" /></el-form-item></el-col>
          <el-col :span="12"><el-form-item label="联系电话" prop="phone"><el-input v-model="form.phone" maxlength="11" /></el-form-item></el-col>
          <el-col :span="12">
            <el-form-item label="案件类型" prop="caseTypeId">
              <el-select v-model="form.caseTypeId" style="width: 100%"><el-option v-for="c in caseTypes" :key="c.id" :value="c.id" :label="c.name" /></el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="来源渠道">
              <el-select v-model="form.channel" style="width: 100%"><el-option v-for="c in LEAD_CHANNELS" :key="c" :value="c" /></el-select>
            </el-form-item>
          </el-col>
          <el-col :span="24">
            <el-form-item label="归属律师（可选）">
              <el-select v-model="form.lawyerId" clearable filterable style="width: 100%" placeholder="暂不分配">
                <el-option v-for="l in lawyers" :key="l.id" :value="l.id" :label="`${l.name}（${l.firm || '—'}）`" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="24"><el-form-item label="案情描述"><el-input v-model="form.description" type="textarea" :rows="4" maxlength="5000" show-word-limit /></el-form-item></el-col>
        </el-row>
      </el-form>
      <template #footer>
        <el-button @click="dialog.visible = false">取消</el-button>
        <el-button type="primary" :loading="dialog.saving" @click="save">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>
