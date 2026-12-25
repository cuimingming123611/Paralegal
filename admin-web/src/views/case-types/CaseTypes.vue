<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { ElMessage } from 'element-plus';
import { api } from '@/api/http';
import type { CaseType } from '@/api/types';
import { confirmAction } from '@/utils/confirm';
import CaseTypeDialog from './CaseTypeDialog.vue';

const list = ref<CaseType[]>([]);
const loading = ref(false);
const dialog = ref<{ visible: boolean; current: CaseType | null }>({ visible: false, current: null });

async function load() {
  loading.value = true;
  try {
    list.value = await api.get<CaseType[]>('/case-types');
  } finally {
    loading.value = false;
  }
}
onMounted(load);

async function toggle(c: CaseType, enabled: boolean) {
  await api.patch(`/case-types/${c.id}/enabled`, { enabled });
  c.enabled = enabled;
  ElMessage.success(enabled ? '已启用' : '已停用，客户端不再展示该案型');
}

async function remove(c: CaseType) {
  const tip = c.leadCount ? `该案型下已有 ${c.leadCount} 条线索，删除后线索保留但不再关联案型。` : '';
  if (!(await confirmAction(`确定删除「${c.name}」吗？字段、追问和智能体提示词将一并删除。${tip}`, '删除案件类型'))) return;
  await api.del(`/case-types/${c.id}`);
  ElMessage.success('已删除');
  load();
}
</script>

<template>
  <div v-loading="loading">
    <div class="page-head">
      <div>
        <div class="page-title">案件类型管理</div>
        <div class="page-desc">设置律师可选的案件分类，配置每个分类需要采集的字段、填写方式与 AI 追问</div>
      </div>
      <el-button type="primary" icon="Plus" @click="dialog = { visible: true, current: null }">新增案件类型</el-button>
    </div>

    <div class="tip-card">
      每个字段可选择「表单填写」（小程序表单页收集）或「对话追问」（AI 在对话中获取）。字段类型决定小程序端的控件样式（文本 / 日期 / 金额 / 单选 / 多选 / 多行 / 附件）；附件只能走表单填写，用户上传后保存在七牛云，AI 不会读取附件内容。
    </div>

    <div v-for="c in list" :key="c.id" class="card case-card">
      <div class="case-icon" :style="{ background: c.color + '14', color: c.color }">{{ c.name.charAt(0) }}</div>
      <div style="flex: 1; min-width: 0">
        <div class="case-name">{{ c.name }}<span class="case-desc">{{ c.desc }}</span></div>
        <div class="case-meta">
          字段 {{ c.fields.length }} 个（表单 {{ c.formFieldCount }} · 对话 {{ c.dialogFieldCount }}） · 追问 {{ c.followupCount }} 条 · 线索 {{ c.leadCount }} 条
        </div>
      </div>
      <el-switch :model-value="c.enabled" @change="(v: string | number | boolean) => toggle(c, !!v)" />
      <el-button size="small" icon="Edit" @click="dialog = { visible: true, current: c }">编辑</el-button>
      <el-button size="small" icon="Delete" type="danger" plain @click="remove(c)" />
    </div>
    <el-empty v-if="!loading && !list.length" description="暂无案件类型，点击右上角新增" />

    <CaseTypeDialog v-model="dialog.visible" :case-type="dialog.current" @saved="load" />
  </div>
</template>

<style scoped>
.case-card { display: flex; align-items: center; gap: 14px; margin-bottom: 14px; }
.case-icon { width: 42px; height: 42px; border-radius: 10px; display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 16px; }
.case-name { font-weight: 700; font-size: 15px; }
.case-desc { font-weight: 400; font-size: 12px; color: var(--ink-3); margin-left: 8px; }
.case-meta { font-size: 12px; color: var(--ink-3); margin-top: 2px; }
</style>
