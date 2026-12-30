<script setup lang="ts">
import { onMounted, reactive, ref, watch } from 'vue';
import { ElMessage, type FormInstance, type FormRules } from 'element-plus';
import { confirmAction } from '@/utils/confirm';
import { api } from '@/api/http';
import type { CaseType, Lawyer, LawyerStatus, Paged } from '@/api/types';
import { fmtTime, LAWYER_STATUS } from '@/utils/format';
import { useBadgeStore } from '@/stores/badges';

type Counts = Record<'all' | LawyerStatus, number>;

const badges = useBadgeStore();
const query = reactive({ status: '' as '' | LawyerStatus, keyword: '', page: 1, pageSize: 20 });
const list = ref<Paged<Lawyer, Counts>>({ items: [], total: 0, counts: { all: 0, pending: 0, approved: 0, disabled: 0 } });
const loading = ref(false);
const caseTypes = ref<CaseType[]>([]);

const filters: { key: '' | LawyerStatus; label: string; count: keyof Counts }[] = [
  { key: '', label: '全部', count: 'all' },
  { key: 'approved', label: '已通过', count: 'approved' },
  { key: 'pending', label: '待审核', count: 'pending' },
  { key: 'disabled', label: '已停用', count: 'disabled' },
];

async function load() {
  loading.value = true;
  try {
    list.value = await api.get('/lawyers', { ...query, status: query.status || undefined, keyword: query.keyword || undefined });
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

onMounted(async () => {
  load();
  caseTypes.value = await api.get<CaseType[]>('/case-types');
});

const caseName = (id: string) => caseTypes.value.find((c) => c.id === id)?.name ?? id;

const detail = ref<Lawyer | null>(null);
async function showDetail(row: Lawyer) {
  detail.value = await api.get<Lawyer>(`/lawyers/${row.id}`);
}

async function setStatus(row: Lawyer, status: LawyerStatus) {
  const text = { approved: row.status === 'pending' ? '通过审核' : '启用', disabled: '停用', pending: '' }[status];
  if (status === 'disabled' && !(await confirmAction(`确定停用「${row.name}」吗？停用后该律师主页对客户不可见。`, '停用律师'))) return;
  await api.patch(`/lawyers/${row.id}/status`, { status });
  ElMessage.success(`已${text}`);
  detail.value = null;
  load();
  badges.refresh();
}

const dialog = reactive({ visible: false, saving: false, id: '' });
const formRef = ref<FormInstance>();
const emptyForm = () => ({ name: '', phone: '', firm: '', city: '', years: '', field: '', intro: '', accept: [] as string[], verified: false });
const form = ref(emptyForm());
const rules: FormRules = {
  name: [{ required: true, message: '请输入姓名', trigger: 'blur' }],
  phone: [
    { required: true, message: '请输入联系电话', trigger: 'blur' },
    { pattern: /^1\d{10}$/, message: '请输入 11 位手机号', trigger: 'blur' },
  ],
};

function openForm(row?: Lawyer) {
  dialog.id = row?.id ?? '';
  form.value = row
    ? { name: row.name, phone: row.phone, firm: row.firm, city: row.city, years: row.years, field: row.field, intro: row.intro, accept: [...row.accept], verified: row.verified }
    : emptyForm();
  dialog.visible = true;
  detail.value = null;
}

async function save() {
  if (!(await formRef.value?.validate().catch(() => false))) return;
  dialog.saving = true;
  try {
    if (dialog.id) await api.put(`/lawyers/${dialog.id}`, form.value);
    else await api.post('/lawyers', form.value);
    ElMessage.success('已保存');
    dialog.visible = false;
    load();
  } finally {
    dialog.saving = false;
  }
}
</script>

<template>
  <div>
    <div class="page-head">
      <div>
        <div class="page-title">律师管理</div>
        <div class="page-desc">查看律师注册信息，审核执业资质，管理律师可接的案件类型</div>
      </div>
      <el-button type="primary" icon="Plus" @click="openForm()">新增律师</el-button>
    </div>

    <div class="toolbar">
      <el-radio-group v-model="query.status" @change="query.page = 1">
        <el-radio-button v-for="f in filters" :key="f.key" :value="f.key">{{ f.label }}（{{ list.counts[f.count] }}）</el-radio-button>
      </el-radio-group>
      <div class="spacer" />
      <el-input v-model="query.keyword" placeholder="搜索姓名 / 律所 / 电话" prefix-icon="Search" clearable style="width: 260px" />
    </div>

    <div class="card" style="padding: 0">
      <el-table v-loading="loading" :data="list.items">
        <el-table-column label="姓名" width="120">
          <template #default="{ row }">
            <b>{{ row.name }}</b>
            <el-icon v-if="row.verified" color="var(--green)" style="margin-left: 4px; vertical-align: -2px" title="已核验"><CircleCheckFilled /></el-icon>
          </template>
        </el-table-column>
        <el-table-column prop="phone" label="联系电话" width="130" />
        <el-table-column prop="firm" label="律所" min-width="160" show-overflow-tooltip />
        <el-table-column prop="city" label="城市" width="80" />
        <el-table-column label="可接案型" min-width="180">
          <template #default="{ row }">
            <el-tag v-for="id in (row as Lawyer).accept" :key="id" size="small" effect="plain" style="margin: 2px">{{ caseName(id) }}</el-tag>
            <span v-if="!row.accept.length" class="muted">—</span>
          </template>
        </el-table-column>
        <el-table-column label="注册时间" width="140">
          <template #default="{ row }">{{ fmtTime(row.createdAt) }}</template>
        </el-table-column>
        <el-table-column label="状态" width="90">
          <template #default="{ row }">
            <el-tag :type="LAWYER_STATUS[row.status as LawyerStatus].type" size="small">{{ LAWYER_STATUS[row.status as LawyerStatus].name }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="230" fixed="right">
          <template #default="{ row }">
            <el-button size="small" @click="showDetail(row as Lawyer)">详情</el-button>
            <el-button size="small" @click="openForm(row as Lawyer)">编辑</el-button>
            <el-button v-if="row.status === 'pending'" size="small" type="success" @click="setStatus(row as Lawyer, 'approved')">通过</el-button>
            <el-button v-else-if="row.status === 'approved'" size="small" type="danger" plain @click="setStatus(row as Lawyer, 'disabled')">停用</el-button>
            <el-button v-else size="small" type="primary" plain @click="setStatus(row as Lawyer, 'approved')">启用</el-button>
          </template>
        </el-table-column>
      </el-table>
      <div style="padding: 12px 16px; display: flex; justify-content: flex-end">
        <el-pagination v-model:current-page="query.page" :page-size="query.pageSize" :total="list.total" layout="total, prev, pager, next" />
      </div>
    </div>

    <el-dialog :model-value="!!detail" title="律师详情" width="560px" @close="detail = null">
      <template v-if="detail">
        <div class="kv-row"><div class="kv-k">姓名</div><div class="kv-v"><b>{{ detail.name }}</b></div></div>
        <div class="kv-row"><div class="kv-k">联系电话</div><div class="kv-v">{{ detail.phone }}</div></div>
        <div class="kv-row"><div class="kv-k">律所</div><div class="kv-v">{{ detail.firm || '—' }}</div></div>
        <div class="kv-row"><div class="kv-k">城市</div><div class="kv-v">{{ detail.city || '—' }}</div></div>
        <div class="kv-row"><div class="kv-k">执业年限</div><div class="kv-v">{{ detail.years || '—' }}</div></div>
        <div class="kv-row"><div class="kv-k">擅长领域</div><div class="kv-v">{{ detail.field || '—' }}</div></div>
        <div class="kv-row"><div class="kv-k">可接案型</div><div class="kv-v">{{ detail.accept.map(caseName).join('、') || '—' }}</div></div>
        <div class="kv-row"><div class="kv-k">身份核验</div><div class="kv-v">{{ detail.verified ? '已核验' : '未核验' }}</div></div>
        <div class="kv-row"><div class="kv-k">累计办案 / 咨询</div><div class="kv-v">{{ detail.caseCount }} 件 / {{ detail.consultCount }} 次</div></div>
        <div class="kv-row"><div class="kv-k">平台线索</div><div class="kv-v">{{ detail.leadCount }} 条</div></div>
        <div class="kv-row"><div class="kv-k">注册时间</div><div class="kv-v">{{ fmtTime(detail.createdAt) }}</div></div>
        <div class="kv-row"><div class="kv-k">个人履历</div><div class="kv-v" style="white-space: pre-line">{{ detail.intro || '—' }}</div></div>
      </template>
      <template #footer>
        <el-button @click="detail = null">关闭</el-button>
        <el-button v-if="detail?.status === 'pending'" type="success" @click="setStatus(detail!, 'approved')">通过审核</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="dialog.visible" :title="dialog.id ? '编辑律师' : '新增律师'" width="640px" :close-on-click-modal="false">
      <el-form ref="formRef" :model="form" :rules="rules" label-position="top">
        <el-row :gutter="16">
          <el-col :span="12"><el-form-item label="姓名" prop="name"><el-input v-model="form.name" maxlength="20" /></el-form-item></el-col>
          <el-col :span="12"><el-form-item label="联系电话" prop="phone"><el-input v-model="form.phone" maxlength="11" /></el-form-item></el-col>
          <el-col :span="12"><el-form-item label="律所名称"><el-input v-model="form.firm" maxlength="60" /></el-form-item></el-col>
          <el-col :span="12"><el-form-item label="城市"><el-input v-model="form.city" maxlength="20" /></el-form-item></el-col>
          <el-col :span="12"><el-form-item label="执业年限"><el-input v-model="form.years" placeholder="如：执业 12 年" maxlength="20" /></el-form-item></el-col>
          <el-col :span="12"><el-form-item label="擅长领域"><el-input v-model="form.field" maxlength="60" /></el-form-item></el-col>
          <el-col :span="24">
            <el-form-item label="可接案型">
              <el-checkbox-group v-model="form.accept">
                <el-checkbox v-for="c in caseTypes" :key="c.id" :value="c.id">{{ c.name }}</el-checkbox>
              </el-checkbox-group>
            </el-form-item>
          </el-col>
          <el-col :span="24"><el-form-item label="个人履历"><el-input v-model="form.intro" type="textarea" :rows="4" maxlength="2000" show-word-limit /></el-form-item></el-col>
          <el-col :span="24"><el-form-item label="身份核验"><el-switch v-model="form.verified" active-text="已核验执业资质" /></el-form-item></el-col>
        </el-row>
      </el-form>
      <template #footer>
        <el-button @click="dialog.visible = false">取消</el-button>
        <el-button type="primary" :loading="dialog.saving" @click="save">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>
