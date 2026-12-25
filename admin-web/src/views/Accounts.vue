<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus';
import { api } from '@/api/http';
import type { Account, AdminRole } from '@/api/types';
import { fmtTime, ROLES } from '@/utils/format';
import { confirmAction } from '@/utils/confirm';
import { useAuthStore } from '@/stores/auth';

const auth = useAuthStore();
const list = ref<Account[]>([]);
const loading = ref(false);

async function load() {
  loading.value = true;
  try {
    list.value = await api.get<Account[]>('/accounts');
  } finally {
    loading.value = false;
  }
}
onMounted(load);

async function toggleStatus(a: Account) {
  const next = a.status === 'active' ? 'disabled' : 'active';
  if (next === 'disabled' && !(await confirmAction(`确定停用账号「${a.username}」吗？该账号将立即无法登录。`, '停用账号'))) return;
  await api.patch(`/accounts/${a.id}/status`, { status: next });
  ElMessage.success(next === 'active' ? '已启用' : '已停用');
  load();
}

async function resetPassword(a: Account) {
  if (!(await confirmAction(`确定重置「${a.username}」的密码吗？原密码将立即失效。`, '重置密码'))) return;
  const { tempPassword } = await api.post<{ tempPassword: string }>(`/accounts/${a.id}/reset-password`);
  await ElMessageBox.alert(`临时密码：${tempPassword}\n\n该密码只显示这一次，请复制后线下告知本人。`, '密码已重置', {
    confirmButtonText: '我已记下',
  });
}

const dialog = reactive({ visible: false, saving: false, id: '' });
const formRef = ref<FormInstance>();
const blank = () => ({ username: '', nickname: '', role: 'operator' as AdminRole, phone: '', email: '', password: '' });
const form = ref(blank());
const rules: FormRules = {
  username: [
    { required: true, message: '请输入用户名', trigger: 'blur' },
    { pattern: /^[a-zA-Z0-9_]{3,32}$/, message: '3-32 位字母、数字或下划线', trigger: 'blur' },
  ],
  nickname: [{ required: true, message: '请输入昵称', trigger: 'blur' }],
  phone: [{ pattern: /^(1\d{10})?$/, message: '请输入 11 位手机号', trigger: 'blur' }],
  email: [{ type: 'email', message: '邮箱格式不正确', trigger: 'blur' }],
  password: [{ validator: (_r, v, cb) => (!dialog.id && (!v || v.length < 6) ? cb(new Error('初始密码至少 6 位')) : cb()), trigger: 'blur' }],
};

function openForm(a?: Account) {
  dialog.id = a?.id ?? '';
  form.value = a ? { username: a.username, nickname: a.nickname, role: a.role, phone: a.phone, email: a.email, password: '' } : blank();
  dialog.visible = true;
}

async function save() {
  if (!(await formRef.value?.validate().catch(() => false))) return;
  dialog.saving = true;
  try {
    const { username, password, ...rest } = form.value;
    if (dialog.id) await api.put(`/accounts/${dialog.id}`, rest);
    else await api.post('/accounts', { ...rest, username, password });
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
        <div class="page-title">系统账号</div>
        <div class="page-desc">管理后台登录账号、角色与权限</div>
      </div>
      <el-button type="primary" icon="Plus" @click="openForm()">新增账号</el-button>
    </div>

    <div class="card" style="padding: 0">
      <el-table v-loading="loading" :data="list">
        <el-table-column prop="username" label="用户名" width="130"><template #default="{ row }"><b>{{ row.username }}</b></template></el-table-column>
        <el-table-column prop="nickname" label="昵称" width="140" />
        <el-table-column label="角色" width="120"><template #default="{ row }">{{ ROLES[row.role as AdminRole].name }}</template></el-table-column>
        <el-table-column prop="phone" label="手机号" width="130" />
        <el-table-column prop="email" label="邮箱" min-width="170" show-overflow-tooltip />
        <el-table-column label="最近登录" width="150"><template #default="{ row }">{{ fmtTime(row.lastLoginAt) }}</template></el-table-column>
        <el-table-column label="状态" width="80">
          <template #default="{ row }"><el-tag :type="row.status === 'active' ? 'success' : 'info'" size="small">{{ row.status === 'active' ? '正常' : '已停用' }}</el-tag></template>
        </el-table-column>
        <el-table-column label="操作" width="230" fixed="right">
          <template #default="{ row }">
            <el-button size="small" @click="openForm(row as Account)">编辑</el-button>
            <el-button size="small" @click="resetPassword(row as Account)">重置密码</el-button>
            <el-button v-if="row.id !== auth.account?.id" size="small" :type="row.status === 'active' ? 'danger' : 'primary'" plain @click="toggleStatus(row as Account)">
              {{ row.status === 'active' ? '停用' : '启用' }}
            </el-button>
          </template>
        </el-table-column>
      </el-table>
    </div>

    <div class="card">
      <div class="card-title">角色说明</div>
      <div v-for="(r, k) in ROLES" :key="k" class="kv-row"><div class="kv-k">{{ r.name }}</div><div class="kv-v">{{ r.desc }}</div></div>
    </div>

    <el-dialog v-model="dialog.visible" :title="dialog.id ? '编辑账号' : '新增账号'" width="560px" :close-on-click-modal="false">
      <el-form ref="formRef" :model="form" :rules="rules" label-position="top">
        <el-row :gutter="16">
          <el-col :span="12"><el-form-item label="用户名" prop="username"><el-input v-model="form.username" :disabled="!!dialog.id" /></el-form-item></el-col>
          <el-col :span="12"><el-form-item label="昵称" prop="nickname"><el-input v-model="form.nickname" /></el-form-item></el-col>
          <el-col :span="12">
            <el-form-item label="角色">
              <el-select v-model="form.role" style="width: 100%" :disabled="dialog.id === auth.account?.id">
                <el-option v-for="(r, k) in ROLES" :key="k" :value="k" :label="r.name" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12"><el-form-item label="手机号" prop="phone"><el-input v-model="form.phone" maxlength="11" /></el-form-item></el-col>
          <el-col :span="24"><el-form-item label="邮箱" prop="email"><el-input v-model="form.email" /></el-form-item></el-col>
          <el-col v-if="!dialog.id" :span="24">
            <el-form-item label="初始密码" prop="password"><el-input v-model="form.password" type="password" show-password autocomplete="new-password" /></el-form-item>
          </el-col>
        </el-row>
      </el-form>
      <template #footer>
        <el-button @click="dialog.visible = false">取消</el-button>
        <el-button type="primary" :loading="dialog.saving" @click="save">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>
