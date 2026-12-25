<script setup lang="ts">
import { ref, watch } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { api } from '@/api/http';
import type { CaseField, CaseType } from '@/api/types';
import { attachmentFormatsText, fieldSourceName, fieldTypeName } from '@/utils/format';
import FieldDialog from './FieldDialog.vue';

const props = defineProps<{ modelValue: boolean; caseType: CaseType | null }>();
const emit = defineEmits<{ 'update:modelValue': [boolean]; saved: [] }>();

type Form = Pick<CaseType, 'name' | 'desc' | 'color' | 'guide' | 'enabled' | 'icon' | 'fields' | 'followups'>;
const blank = (): Form => ({ name: '', desc: '', color: '#1d3a6e', guide: '', enabled: true, icon: '', fields: [], followups: [] });
const form = ref<Form>(blank());
const saving = ref(false);

watch(
  () => props.modelValue,
  (open) => {
    if (!open) return;
    const c = props.caseType;
    form.value = c
      ? JSON.parse(JSON.stringify({ name: c.name, desc: c.desc, color: c.color, guide: c.guide, enabled: c.enabled, icon: c.icon, fields: c.fields, followups: c.followups }))
      : blank();
  },
);

const fieldDialog = ref({ visible: false, index: -1 });
function editField(index: number) {
  fieldDialog.value = { visible: true, index };
}
function onFieldSaved(f: CaseField) {
  const i = fieldDialog.value.index;
  if (i < 0) form.value.fields.push(f);
  else form.value.fields[i] = f;
}
function moveField(i: number, dir: -1 | 1) {
  const list = form.value.fields;
  const j = i + dir;
  if (j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
}

async function addFollowup() {
  try {
    const { value } = await ElMessageBox.prompt('请输入 AI 追问的问题内容', '添加追问', {
      inputType: 'textarea',
      inputValidator: (v) => !!v?.trim() || '请输入追问内容',
    });
    form.value.followups.push(value.trim());
  } catch {
    /* 取消 */
  }
}

async function save() {
  if (!form.value.name.trim()) return ElMessage.warning('请填写案件类型名称');
  saving.value = true;
  try {
    if (props.caseType) await api.put(`/case-types/${props.caseType.id}`, form.value);
    else await api.post('/case-types', form.value);
    ElMessage.success('已保存');
    emit('update:modelValue', false);
    emit('saved');
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <el-dialog :model-value="modelValue" :title="caseType ? '编辑案件类型' : '新增案件类型'" width="820px" top="5vh" :close-on-click-modal="false" @update:model-value="emit('update:modelValue', $event)">
    <el-form label-position="top">
      <el-row :gutter="16">
        <el-col :span="12"><el-form-item label="案件类型名称" required><el-input v-model="form.name" maxlength="30" /></el-form-item></el-col>
        <el-col :span="12"><el-form-item label="描述"><el-input v-model="form.desc" placeholder="例如：欠薪 · 未签合同" maxlength="60" /></el-form-item></el-col>
        <el-col :span="12"><el-form-item label="标识色"><el-color-picker v-model="form.color" :predefine="['#1d3a6e', '#b3382c', '#b7791f', '#1d7a4f', '#6b46c1', '#2b6cb0']" /></el-form-item></el-col>
        <el-col :span="12"><el-form-item label="启用状态"><el-switch v-model="form.enabled" active-text="对客户可见" /></el-form-item></el-col>
        <el-col :span="24">
          <el-form-item label="引导语（AI 开场白）">
            <el-input v-model="form.guide" type="textarea" :rows="2" maxlength="500" show-word-limit placeholder="客户选择该案型后，AI 首先说出的引导语" />
          </el-form-item>
        </el-col>
      </el-row>
    </el-form>

    <div class="section-head">
      <div><b>采集字段</b><span class="muted">（配置用户需要填写的信息）</span></div>
      <el-button type="primary" size="small" icon="Plus" @click="editField(-1)">添加字段</el-button>
    </div>
    <div class="item-list">
      <div v-for="(f, i) in form.fields" :key="f.id || i" class="item">
        <div class="item-main">
          <div class="item-label">{{ i + 1 }}. {{ f.label }} <span v-if="f.required" style="color: var(--red)">*</span></div>
          <div class="item-meta">
            <el-tag size="small" effect="plain">{{ fieldTypeName(f.type) }}</el-tag>
            <el-tag size="small" :type="f.source === 'form' ? 'primary' : 'warning'" effect="light">{{ fieldSourceName(f.source) }}</el-tag>
            <span v-if="f.type === 'attachment'">最多 {{ f.maxCount || 1 }} 个 · {{ attachmentFormatsText(f.formats) }}</span>
            <span v-else-if="f.options.length">选项：{{ f.options.join(' / ') }}</span>
          </div>
        </div>
        <el-button-group>
          <el-button size="small" icon="Top" :disabled="i === 0" @click="moveField(i, -1)" />
          <el-button size="small" icon="Bottom" :disabled="i === form.fields.length - 1" @click="moveField(i, 1)" />
          <el-button size="small" icon="Edit" @click="editField(i)" />
          <el-button size="small" icon="Delete" type="danger" plain @click="form.fields.splice(i, 1)" />
        </el-button-group>
      </div>
      <div v-if="!form.fields.length" class="empty">暂无字段，点击右上角「添加字段」</div>
    </div>

    <div class="section-head">
      <div><b>AI 追问</b><span class="muted">（对话中依次追问）</span></div>
      <el-button size="small" icon="Plus" @click="addFollowup">添加追问</el-button>
    </div>
    <div class="item-list">
      <div v-for="(q, i) in form.followups" :key="i" class="item">
        <div class="item-main">
          <div class="item-label">追问 {{ i + 1 }}</div>
          <el-input v-model="form.followups[i]" type="textarea" autosize size="small" />
        </div>
        <el-button size="small" icon="Delete" type="danger" plain @click="form.followups.splice(i, 1)" />
      </div>
      <div v-if="!form.followups.length" class="empty">暂无 AI 追问</div>
    </div>

    <template #footer>
      <el-button @click="emit('update:modelValue', false)">取消</el-button>
      <el-button type="primary" :loading="saving" @click="save">保存</el-button>
    </template>

    <FieldDialog v-model="fieldDialog.visible" :field="fieldDialog.index >= 0 ? form.fields[fieldDialog.index] : null" @save="onFieldSaved" />
  </el-dialog>
</template>

<style scoped>
.section-head { display: flex; align-items: center; justify-content: space-between; margin: 18px 0 10px; }
.section-head .muted { font-size: 12px; margin-left: 4px; }
.item-list { border: 1px solid var(--line); border-radius: 10px; }
.item { display: flex; align-items: center; gap: 12px; padding: 10px 14px; border-bottom: 1px solid var(--line); }
.item:last-child { border-bottom: none; }
.item-main { flex: 1; min-width: 0; }
.item-label { font-weight: 600; margin-bottom: 4px; }
.item-meta { display: flex; gap: 6px; align-items: center; font-size: 12px; color: var(--ink-3); flex-wrap: wrap; }
.empty { padding: 20px; text-align: center; color: var(--ink-3); }
</style>
