<script setup lang="ts">
import { onMounted, reactive, ref, watch } from 'vue';
import { ElMessage } from 'element-plus';
import { api } from '@/api/http';
import type { ClientUser } from '@/api/types';
import { confirmAction } from '@/utils/confirm';
import { fmtTime } from '@/utils/format';

const query = reactive({ keyword: '', page: 1, pageSize: 20 });
const list = ref<{ items: ClientUser[]; total: number }>({ items: [], total: 0 });
const loading = ref(false);

async function load() {
  loading.value = true;
  try {
    list.value = await api.get('/clients', { ...query, keyword: query.keyword || undefined });
  } finally {
    loading.value = false;
  }
}

let timer: ReturnType<typeof setTimeout>;
watch(() => query.keyword, () => {
  clearTimeout(timer);
  timer = setTimeout(() => {
    if (query.page === 1) load();
    else query.page = 1;
  }, 300);
});
watch(() => query.page, load);
onMounted(load);

async function remove(row: ClientUser) {
  const who = row.name || '这名客户';
  const tip = row.leadCount
    ? `该客户已有 ${row.leadCount} 条线索，删除后线索保留，但不再关联这名客户。`
    : '该微信用户再次咨询时，会重新建立客户记录。';
  if (!(await confirmAction(`确定删除「${who}」吗？${tip}`, '删除客户'))) return;
  await api.del(`/clients/${row.id}`);
  ElMessage.success('已删除');
  if (list.value.items.length === 1 && query.page > 1) query.page -= 1;
  else load();
}
</script>

<template>
  <div>
    <div class="page-head">
      <div>
        <div class="page-title">客户管理</div>
        <div class="page-desc">查看通过小程序提交过咨询的客户。删除客户不会删除线索。</div>
      </div>
    </div>

    <div class="toolbar">
      <el-input v-model="query.keyword" placeholder="搜索称呼 / 手机号" prefix-icon="Search" clearable style="width: 260px" />
    </div>

    <div class="card" style="padding: 0">
      <el-table v-loading="loading" :data="list.items">
        <el-table-column label="称呼" min-width="140">
          <template #default="{ row }">
            <b v-if="row.name">{{ row.name }}</b>
            <span v-else class="muted">未填写</span>
          </template>
        </el-table-column>
        <el-table-column label="手机号" width="150">
          <template #default="{ row }">{{ row.phone || '—' }}</template>
        </el-table-column>
        <el-table-column label="线索数" width="100">
          <template #default="{ row }">{{ row.leadCount }}</template>
        </el-table-column>
        <el-table-column label="创建时间" width="170">
          <template #default="{ row }">{{ fmtTime(row.createdAt) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="100" fixed="right">
          <template #default="{ row }">
            <el-button size="small" type="danger" plain @click="remove(row as ClientUser)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
      <div style="padding: 12px 16px; display: flex; justify-content: flex-end">
        <el-pagination v-model:current-page="query.page" :page-size="query.pageSize" :total="list.total" layout="total, prev, pager, next" />
      </div>
    </div>
  </div>
</template>
