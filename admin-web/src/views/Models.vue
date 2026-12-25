<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import { ElMessage, type FormInstance, type FormRules } from 'element-plus';
import { api } from '@/api/http';
import type { LlmModel } from '@/api/types';
import { MODEL_VENDORS } from '@/utils/format';
import { confirmAction } from '@/utils/confirm';
import { useAuthStore } from '@/stores/auth';

const auth = useAuthStore();
const canEdit = auth.can('superadmin');
const list = ref<LlmModel[]>([]);
const loading = ref(false);

async function load() {
  loading.value = true;
  try {
    list.value = await api.get<LlmModel[]>('/models');
  } finally {
    loading.value = false;
  }
}
onMounted(load);

async function toggle(m: LlmModel, enabled: boolean) {
  await api.patch(`/models/${m.id}/enabled`, { enabled });
  m.enabled = enabled;
  ElMessage.success(enabled ? '已启用' : '已停用');
}

async function remove(m: LlmModel) {
  const tip = m.agentCount ? `有 ${m.agentCount} 个智能体的某些场景正在使用该模型，删除后这些场景会变为未绑定。` : '';
  if (!(await confirmAction(`确定删除模型「${m.modelName}」吗？${tip}`, '删除模型'))) return;
  await api.del(`/models/${m.id}`);
  ElMessage.success('已删除');
  load();
}

const dialog = reactive({ visible: false, saving: false, id: '', mask: '' });
const formRef = ref<FormInstance>();
const blank = () => ({ vendor: 'DeepSeek', modelName: '', baseUrl: '', apiKey: '', temperature: 0.7, maxTokens: 8192, usage: '', enabled: true, thinking: true });
const form = ref(blank());
const rules: FormRules = {
  modelName: [{ required: true, message: '请输入模型名称', trigger: 'blur' }],
  baseUrl: [
    { required: true, message: '请输入 Base URL', trigger: 'blur' },
    { pattern: /^https?:\/\//, message: '需以 http:// 或 https:// 开头', trigger: 'blur' },
  ],
  apiKey: [{ validator: (_r, v, cb) => (!dialog.id && !v ? cb(new Error('请输入 API Key')) : cb()), trigger: 'blur' }],
};

function openForm(m?: LlmModel) {
  dialog.id = m?.id ?? '';
  dialog.mask = m?.apiKeyMask ?? '';
  form.value = m
    ? { vendor: m.vendor, modelName: m.modelName, baseUrl: m.baseUrl, apiKey: '', temperature: m.temperature, maxTokens: m.maxTokens, usage: m.usage, enabled: m.enabled, thinking: m.thinking !== false }
    : blank();
  dialog.visible = true;
}

async function save() {
  if (!(await formRef.value?.validate().catch(() => false))) return;
  dialog.saving = true;
  try {
    const body = { ...form.value, apiKey: form.value.apiKey.trim() || undefined };
    if (dialog.id) await api.put(`/models/${dialog.id}`, body);
    else await api.post('/models', body);
    ElMessage.success('已保存，API Key 已加密存储');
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
        <div class="page-title">模型管理</div>
        <div class="page-desc">配置可调用的大模型、API 地址与密钥，供智能体调用（各厂商按 OpenAI 兼容接口接入）</div>
      </div>
      <el-button v-if="canEdit" type="primary" icon="Plus" @click="openForm()">新增模型</el-button>
    </div>
    <div class="tip-card">
      API Key 在服务端加密存储，页面只展示脱敏值（前 3 位 + 后 4 位）。{{ canEdit ? '编辑时 API Key 留空表示不修改。' : '仅超级管理员可新增或修改模型。' }}
    </div>

    <div class="card" style="padding: 0">
      <el-table v-loading="loading" :data="list">
        <el-table-column prop="vendor" label="厂商" width="110" />
        <el-table-column prop="modelName" label="模型" min-width="150"><template #default="{ row }"><b>{{ row.modelName }}</b></template></el-table-column>
        <el-table-column prop="baseUrl" label="Base URL" min-width="220" show-overflow-tooltip />
        <el-table-column label="API Key" width="160"><template #default="{ row }"><code>{{ row.apiKeyMask || '未配置' }}</code></template></el-table-column>
        <el-table-column prop="temperature" label="温度" width="70" />
        <el-table-column prop="maxTokens" label="最大 Token" width="100" />
        <el-table-column label="思考" width="80"><template #default="{ row }">{{ row.thinking === false ? '关闭' : '开启' }}</template></el-table-column>
        <el-table-column prop="usage" label="用途" min-width="140" show-overflow-tooltip />
        <el-table-column label="使用中" width="80"><template #default="{ row }">{{ row.agentCount }} 个</template></el-table-column>
        <el-table-column label="启用" width="80">
          <template #default="{ row }">
            <el-switch :model-value="row.enabled" :disabled="!canEdit" @change="(v: string | number | boolean) => toggle(row as LlmModel, !!v)" />
          </template>
        </el-table-column>
        <el-table-column v-if="canEdit" label="操作" width="130" fixed="right">
          <template #default="{ row }">
            <el-button size="small" @click="openForm(row as LlmModel)">编辑</el-button>
            <el-button size="small" type="danger" plain icon="Delete" @click="remove(row as LlmModel)" />
          </template>
        </el-table-column>
      </el-table>
    </div>

    <el-dialog v-model="dialog.visible" :title="dialog.id ? '编辑模型' : '新增模型'" width="600px" :close-on-click-modal="false">
      <el-form ref="formRef" :model="form" :rules="rules" label-position="top">
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="厂商">
              <el-select v-model="form.vendor" style="width: 100%"><el-option v-for="v in MODEL_VENDORS" :key="v" :value="v" /></el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12"><el-form-item label="模型名称" prop="modelName"><el-input v-model="form.modelName" placeholder="如 deepseek-chat" /></el-form-item></el-col>
          <el-col :span="24"><el-form-item label="Base URL" prop="baseUrl"><el-input v-model="form.baseUrl" placeholder="如 https://api.deepseek.com" /></el-form-item></el-col>
          <el-col :span="24">
            <el-form-item label="API Key" prop="apiKey">
              <el-input v-model="form.apiKey" type="password" show-password autocomplete="off" :placeholder="dialog.id ? `当前：${dialog.mask}，留空不修改` : 'sk-...'" />
            </el-form-item>
          </el-col>
          <el-col :span="12"><el-form-item label="温度（0-2）"><el-input-number v-model="form.temperature" :min="0" :max="2" :step="0.1" :precision="1" style="width: 100%" /></el-form-item></el-col>
          <el-col :span="12"><el-form-item label="最大 Token"><el-input-number v-model="form.maxTokens" :min="1" :max="128000" :step="256" style="width: 100%" /><div class="form-tip">{{ form.thinking ? '开启思考时，思考过程也计入上限，建议不低于 8192' : '关闭思考后只生成正文，短问题可以设小一些' }}</div></el-form-item></el-col>
          <el-col :span="24">
            <el-form-item label="开启思考">
              <el-switch v-model="form.thinking" />
              <div class="form-tip">对 DeepSeek 生效。关闭后直接输出正文，不再先生成思考过程，追问会更快。分析、建议若需要更完整的推理，可以保持开启，或单独建一个开启思考的模型。</div>
            </el-form-item>
          </el-col>
          <el-col :span="18"><el-form-item label="用途说明"><el-input v-model="form.usage" placeholder="如：追问 / 摘要 / 分析 / 建议" /></el-form-item></el-col>
          <el-col :span="6"><el-form-item label="启用"><el-switch v-model="form.enabled" /></el-form-item></el-col>
        </el-row>
      </el-form>
      <template #footer>
        <el-button @click="dialog.visible = false">取消</el-button>
        <el-button type="primary" :loading="dialog.saving" @click="save">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>
