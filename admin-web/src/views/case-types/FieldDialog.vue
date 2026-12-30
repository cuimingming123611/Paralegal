<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { ElMessage } from 'element-plus';
import type { AttachmentFormat, CaseField } from '@/api/types';
import {
  ATTACHMENT_FORMATS,
  ATTACHMENT_MAX_COUNT,
  ATTACHMENT_MAX_SIZE_MB,
  FIELD_SOURCES,
  FIELD_TYPES,
  attachmentFormatsText,
} from '@/utils/format';

const props = defineProps<{ modelValue: boolean; field: CaseField | null }>();
const emit = defineEmits<{ 'update:modelValue': [boolean]; save: [CaseField] }>();

const blank = (): CaseField => ({
  id: '',
  label: '',
  type: 'text',
  source: 'form',
  required: false,
  placeholder: '',
  options: [],
  maxCount: 1,
  formats: ['image', 'pdf', 'word', 'excel'],
});
const form = ref<CaseField>(blank());
const optionsText = ref('');
const isChoice = computed(() => form.value.type === 'single' || form.value.type === 'multi');
const isAttachment = computed(() => form.value.type === 'attachment');
/** 附件字段只能由用户在表单里上传，AI 对话追问无法索取文件 */
const sourceLocked = computed(() => isAttachment.value);

watch(
  () => props.modelValue,
  (open) => {
    if (!open) return;
    form.value = props.field ? JSON.parse(JSON.stringify(props.field)) : blank();
    form.value.maxCount = form.value.maxCount && form.value.maxCount >= 1 ? form.value.maxCount : 1;
    form.value.formats = form.value.formats?.length ? form.value.formats : ATTACHMENT_FORMATS.map((f) => f.key);
    optionsText.value = (form.value.options || []).join('\n');
  },
);

watch(
  () => form.value.type,
  (type) => {
    if (type === 'attachment' && form.value.source !== 'form') form.value.source = 'form';
  },
);

function submit() {
  const f = { ...form.value, label: form.value.label.trim(), placeholder: form.value.placeholder.trim() };
  if (!f.label) return ElMessage.warning('请填写字段名称');
  if (isAttachment.value) {
    const maxCount = Number(f.maxCount);
    if (!Number.isInteger(maxCount) || maxCount < 1) return ElMessage.warning('附件数量最少 1 个');
    if (maxCount > ATTACHMENT_MAX_COUNT) return ElMessage.warning(`附件数量最多 ${ATTACHMENT_MAX_COUNT} 个`);
    if (!f.formats?.length) return ElMessage.warning('请至少选择一种允许的附件格式');
    f.maxCount = maxCount;
    f.options = [];
    f.source = 'form';
    f.placeholder = attachmentFormatsText(f.formats);
  } else {
    f.maxCount = undefined;
    f.formats = undefined;
    f.options = isChoice.value ? optionsText.value.split('\n').map((s) => s.trim()).filter(Boolean) : [];
    if (isChoice.value && f.options.length < 2) return ElMessage.warning('单选 / 多选至少需要 2 个选项');
  }
  emit('save', f);
  emit('update:modelValue', false);
}
</script>

<template>
  <el-dialog :model-value="modelValue" :title="field ? '编辑字段' : '添加字段'" width="560px" append-to-body :close-on-click-modal="false" @update:model-value="emit('update:modelValue', $event)">
    <el-form label-position="top">
      <el-form-item label="字段名称" required>
        <el-input v-model="form.label" placeholder="例如：用人单位名称" maxlength="50" />
      </el-form-item>
      <el-row :gutter="16">
        <el-col :span="12">
          <el-form-item label="字段类型">
            <el-select v-model="form.type" style="width: 100%">
              <el-option v-for="t in FIELD_TYPES" :key="t.key" :value="t.key" :label="t.name">
                {{ t.name }}<span class="muted" style="margin-left: 8px; font-size: 12px">{{ t.desc }}</span>
              </el-option>
            </el-select>
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="填写方式">
            <el-select v-model="form.source" style="width: 100%" :disabled="sourceLocked">
              <el-option v-for="s in FIELD_SOURCES" :key="s.key" :value="s.key" :label="s.name">
                {{ s.name }}<span class="muted" style="margin-left: 8px; font-size: 12px">{{ s.desc }}</span>
              </el-option>
            </el-select>
            <div v-if="isAttachment" class="muted" style="font-size: 12px">附件只能由用户在表单页上传</div>
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="是否必填"><el-switch v-model="form.required" /></el-form-item>
        </el-col>
        <el-col v-if="!isAttachment" :span="12">
          <el-form-item label="占位提示"><el-input v-model="form.placeholder" placeholder="例如：请输入…" /></el-form-item>
        </el-col>
      </el-row>
      <template v-if="isAttachment">
        <el-form-item label="允许上传数量" required>
          <el-input-number v-model="form.maxCount" :min="1" :max="ATTACHMENT_MAX_COUNT" :step="1" step-strictly />
          <span class="muted" style="margin-left: 10px; font-size: 12px">最少 1 个，最多 {{ ATTACHMENT_MAX_COUNT }} 个；单个文件不超过 {{ ATTACHMENT_MAX_SIZE_MB }}MB</span>
        </el-form-item>
        <el-form-item label="允许的格式" required>
          <el-checkbox-group v-model="form.formats">
            <el-checkbox v-for="f in ATTACHMENT_FORMATS" :key="f.key" :value="f.key">
              {{ f.name }}<span class="muted" style="margin-left: 6px; font-size: 12px">{{ f.exts }}</span>
            </el-checkbox>
          </el-checkbox-group>
          <div class="muted" style="font-size: 12px; width: 100%">小程序端只能从微信聊天会话选择 PDF / Word / Excel，图片可从相册或拍照选择</div>
        </el-form-item>
      </template>
      <el-form-item v-if="isChoice" label="选项（每行一个）" required>
        <el-input v-model="optionsText" type="textarea" :rows="5" placeholder="选项1&#10;选项2&#10;选项3" />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="emit('update:modelValue', false)">取消</el-button>
      <el-button type="primary" @click="submit">确定</el-button>
    </template>
  </el-dialog>
</template>
