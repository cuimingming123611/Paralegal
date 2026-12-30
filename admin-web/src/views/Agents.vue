<script setup lang="ts">
import { onMounted, reactive, ref, watch } from 'vue';
import { ElMessage } from 'element-plus';
import { api, postSse } from '@/api/http';
import type { AgentDetail, AgentListItem, LlmModel, PromptKind } from '@/api/types';
import { fmtTime } from '@/utils/format';

const PROMPT_META: { key: PromptKind; name: string; desc: string }[] = [
  { key: 'followup', name: 'AI 追问', desc: '在对话中引导客户补充关键事实' },
  { key: 'summary', name: '案情摘要', desc: '将对话内容整理为结构化案件摘要' },
  { key: 'analysis', name: 'AI 分析', desc: '分析法律关系、争议焦点与证据' },
  { key: 'advice', name: 'AI 建议', desc: '给出可执行的行动建议' },
];
const VARS = [
  { v: '{case_name}', d: '案件类型' },
  { v: '{user_input}', d: '用户输入' },
  { v: '{dialogue}', d: '对话记录' },
  { v: '{summary}', d: '已生成摘要' },
];

const list = ref<AgentListItem[]>([]);
const models = ref<LlmModel[]>([]);
const loading = ref(false);

async function load() {
  loading.value = true;
  try {
    [list.value, models.value] = await Promise.all([api.get<AgentListItem[]>('/agents'), api.get<LlmModel[]>('/models')]);
  } finally {
    loading.value = false;
  }
}
onMounted(load);

const dialog = reactive({ visible: false, saving: false, tab: 'followup' as PromptKind });
const form = ref<AgentDetail | null>(null);

async function openEdit(row: AgentListItem) {
  form.value = await api.get<AgentDetail>(`/agents/${row.caseTypeId}`);
  dialog.tab = 'followup';
  dialog.visible = true;
}

const SAMPLE = '我2022年3月入职一家公司，月薪12000元。上个月公司突然口头通知我不用来上班了，没有书面通知，也没提赔偿，最后一个月工资还没发。';

const trial = reactive({ open: false, sample: SAMPLE, running: false, output: '', result: '', elapsed: 0 });
let trialAbort: AbortController | null = null;

async function runTrial() {
  if (!form.value) return;
  if (!trial.sample.trim()) return ElMessage.warning('请填写测试用的案情描述');
  trialAbort = new AbortController();
  Object.assign(trial, { running: true, output: '', result: '', elapsed: 0 });
  const started = Date.now();
  const timer = setInterval(() => (trial.elapsed = Math.round((Date.now() - started) / 1000)), 1000);
  try {
    await postSse(
      `/agents/${form.value.caseTypeId}/test`,
      { scene: dialog.tab, prompt: form.value.prompts[dialog.tab], modelId: form.value.models[dialog.tab] || undefined, sample: { description: trial.sample } },
      {
        onDelta: (t) => (trial.output += t),
        onDone: (d) => (trial.result = typeof d.result === 'string' ? d.result : JSON.stringify(d.result, null, 2)),
      },
      trialAbort.signal,
    );
  } catch {
    /* 错误已提示 */
  } finally {
    clearInterval(timer);
    trial.running = false;
    trialAbort = null;
  }
}

function stopTrial() {
  trialAbort?.abort();
}

watch(() => dialog.visible, (v) => !v && stopTrial());

function applyModelToAll(from: PromptKind) {
  if (!form.value) return;
  const id = form.value.models[from];
  if (!id) return;
  for (const p of PROMPT_META) form.value.models[p.key] = id;
  ElMessage.success('已应用到四个场景，保存后生效');
}

function modelLabel(id: string | null) {
  const m = models.value.find((x) => x.id === id);
  return m ? `${m.vendor} · ${m.modelName}${m.enabled ? '' : '（已停用）'}` : '';
}

async function save() {
  if (!form.value) return;
  dialog.saving = true;
  try {
    await api.put(`/agents/${form.value.caseTypeId}`, { models: form.value.models, prompts: form.value.prompts });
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
        <div class="page-title">智能体管理</div>
        <div class="page-desc">为每种案件类型的追问、摘要、分析、建议分别绑定模型，并配置对应提示词</div>
      </div>
    </div>
    <div class="tip-card">
      业务闭环：模型管理配置模型 → 智能体管理按场景选模型 + 写提示词 → 小程序按案型和场景取模型与提示词调用。
      提示词支持变量：<code v-for="x in VARS" :key="x.v" style="margin: 0 4px" :title="x.d">{{ x.v }}</code>
    </div>

    <div class="card" style="padding: 0">
      <el-table v-loading="loading" :data="list">
        <el-table-column label="案件类型" min-width="160">
          <template #default="{ row }">
            <span class="dot" :style="{ background: row.color }" /><b>{{ row.caseName }}</b>
            <el-tag v-if="!row.enabled" size="small" type="info" style="margin-left: 6px">案型已停用</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="提示词" width="120">
          <template #default="{ row }">
            <el-tag :type="row.promptCount === 4 ? 'success' : 'warning'" size="small">{{ row.promptCount }}/4 已配置</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="场景模型" min-width="280">
          <template #default="{ row }">
            <div class="scene-models">
              <span v-for="p in PROMPT_META" :key="p.key" class="scene-model">
                <span class="muted">{{ p.name }}</span>
                <el-tag v-if="(row as AgentListItem).models[p.key]" size="small" :type="(row as AgentListItem).models[p.key]!.enabled ? undefined : 'danger'" effect="plain">
                  {{ (row as AgentListItem).models[p.key]!.modelName }}
                </el-tag>
                <el-tag v-else size="small" type="warning">未绑定</el-tag>
              </span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="更新时间" width="150"><template #default="{ row }">{{ fmtTime(row.updatedAt) }}</template></el-table-column>
        <el-table-column label="操作" width="110" fixed="right">
          <template #default="{ row }"><el-button size="small" type="primary" icon="Edit" @click="openEdit(row as AgentListItem)">配置</el-button></template>
        </el-table-column>
      </el-table>
    </div>

    <el-dialog v-model="dialog.visible" :title="`智能体配置 · ${form?.caseName ?? ''}`" width="820px" top="5vh" :close-on-click-modal="false">
      <template v-if="form">
        <el-tabs v-model="dialog.tab">
          <el-tab-pane v-for="p in PROMPT_META" :key="p.key" :name="p.key">
            <template #label>
              {{ p.name }}
              <el-icon v-if="form.prompts[p.key].trim() && form.models[p.key]" color="var(--green)" style="margin-left: 4px"><CircleCheckFilled /></el-icon>
            </template>
            <div class="muted" style="font-size: 12px; margin-bottom: 8px">{{ p.desc }}</div>
            <el-form label-position="top">
              <el-form-item :label="`${p.name}使用的模型`">
                <el-select v-model="form.models[p.key]" clearable placeholder="请选择模型" style="width: 100%" no-data-text="暂无模型，请先在「模型管理」中添加">
                  <el-option v-for="m in models" :key="m.id" :value="m.id" :label="`${m.vendor} · ${m.modelName}${m.enabled ? '' : '（已停用）'}`" />
                </el-select>
                <div class="form-tip">
                  <template v-if="!models.length">还没有可用模型，请先到 <router-link :to="{ name: 'models' }">模型管理</router-link> 添加。</template>
                  <el-button v-else link type="primary" :disabled="!form.models[p.key]" @click="applyModelToAll(p.key)">将「{{ modelLabel(form.models[p.key]) || '当前模型' }}」用于全部场景</el-button>
                </div>
              </el-form-item>
            </el-form>
            <el-input v-model="form.prompts[p.key]" type="textarea" :rows="10" maxlength="8000" show-word-limit :placeholder="`请输入「${p.name}」提示词`" />
          </el-tab-pane>
        </el-tabs>

        <div class="trial">
          <div class="trial-head" @click="trial.open = !trial.open">
            <el-icon><component :is="trial.open ? 'ArrowDown' : 'ArrowRight'" /></el-icon>
            <b>试跑当前提示词</b>
            <span class="muted">用编辑中（未保存）的「{{ PROMPT_META.find((p) => p.key === dialog.tab)?.name }}」提示词和所选模型调用一次，不影响线上</span>
          </div>
          <template v-if="trial.open">
            <el-input v-model="trial.sample" type="textarea" :rows="3" maxlength="2000" placeholder="测试用的案情描述" />
            <div style="margin: 10px 0; display: flex; align-items: center; gap: 10px">
              <el-button v-if="!trial.running" type="primary" plain icon="VideoPlay" @click="runTrial">试跑</el-button>
              <el-button v-else type="danger" plain icon="VideoPause" @click="stopTrial">停止</el-button>
              <span v-if="trial.running" class="muted">{{ trial.output ? '生成中' : '模型思考中' }}… {{ trial.elapsed }}s</span>
              <span v-else-if="trial.elapsed" class="muted">用时 {{ trial.elapsed }}s</span>
            </div>
            <pre v-if="trial.result || trial.output" class="trial-out">{{ trial.result || trial.output }}</pre>
          </template>
        </div>
      </template>
      <template #footer>
        <el-button @click="dialog.visible = false">取消</el-button>
        <el-button type="primary" :loading="dialog.saving" @click="save">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.trial { margin-top: 14px; border: 1px solid var(--line); border-radius: var(--radius); padding: 10px 14px; background: #f8fafc; }
.trial-head { display: flex; align-items: center; gap: 8px; cursor: pointer; font-size: 13px; }
.trial-head + * { margin-top: 10px; }
.trial-out { white-space: pre-wrap; word-break: break-all; background: #fff; border: 1px solid var(--line); border-radius: 6px; padding: 10px 12px; font-size: 13px; line-height: 1.7; max-height: 320px; overflow: auto; margin: 0; font-family: inherit; }
.scene-models { display: flex; flex-wrap: wrap; gap: 6px 14px; }
.scene-model { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; }
.dot { display: inline-block; width: 8px; height: 8px; border-radius: 50%; margin-right: 8px; vertical-align: middle; }
</style>
