<script setup lang="ts">
import { computed, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { confirmAction } from '@/utils/confirm';
import { menuRoutes } from '@/router';
import { useAuthStore } from '@/stores/auth';
import { useBadgeStore } from '@/stores/badges';
import { ROLES } from '@/utils/format';
import { BRAND_NAME, BRAND_SUB } from '@/config';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const badges = useBadgeStore();

const groups = computed(() => {
  const out: { group: string; items: typeof menuRoutes }[] = [];
  for (const r of menuRoutes) {
    if (r.meta?.roles && !auth.can(...r.meta.roles)) continue;
    const g = r.meta?.group ?? '';
    let bucket = out.find((x) => x.group === g);
    if (!bucket) out.push((bucket = { group: g, items: [] }));
    bucket.items.push(r);
  }
  return out;
});

function badgeOf(name: unknown) {
  if (name === 'leads') return badges.pendingLeads;
  if (name === 'lawyers') return badges.pendingLawyers;
  return 0;
}

watch(() => route.fullPath, () => badges.refresh(), { immediate: true });

async function logout() {
  if (!(await confirmAction('确定退出登录吗？', '提示', false))) return;
  auth.logout();
  router.replace({ name: 'login' });
}
</script>

<template>
  <div class="layout">
    <aside class="sidebar">
      <div class="brand">
        <div class="brand-logo">律</div>
        <div>
          <div class="brand-name">{{ BRAND_NAME }} · 管理后台</div>
          <div class="brand-sub">{{ BRAND_SUB }}</div>
        </div>
      </div>
      <nav>
        <template v-for="g in groups" :key="g.group">
          <div class="nav-group">{{ g.group }}</div>
          <router-link
            v-for="m in g.items"
            :key="String(m.name)"
            :to="{ name: m.name }"
            class="nav-item"
            :class="{ active: route.name === m.name }"
          >
            <el-icon :size="18"><component :is="m.meta?.icon" /></el-icon>
            <span>{{ m.meta?.title }}</span>
            <span v-if="badgeOf(m.name) > 0" class="nav-badge">{{ badgeOf(m.name) }}</span>
          </router-link>
        </template>
      </nav>
      <div class="sidebar-foot">v0.1.0</div>
    </aside>

    <div class="main">
      <header class="topbar">
        <div class="topbar-title">{{ route.meta.title }}</div>
        <div class="topbar-crumb">{{ route.meta.desc }}</div>
        <div class="topbar-right">
          <el-dropdown trigger="click">
            <div class="topbar-user">
              <div class="topbar-avatar">{{ (auth.account?.nickname || auth.account?.username || 'A').charAt(0) }}</div>
              <span>{{ auth.account?.nickname || auth.account?.username }} · {{ auth.role ? ROLES[auth.role].name : '' }}</span>
              <el-icon><ArrowDown /></el-icon>
            </div>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item @click="logout">退出登录</el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </div>
      </header>
      <main class="content">
        <router-view />
      </main>
    </div>
  </div>
</template>

<style scoped>
.layout { display: flex; min-height: 100vh; }
.sidebar {
  width: 224px;
  background: linear-gradient(180deg, #16294d 0%, #1d3a6e 100%);
  color: #fff;
  position: fixed;
  inset: 0 auto 0 0;
  display: flex;
  flex-direction: column;
  z-index: 20;
}
.brand { padding: 20px 20px 16px; display: flex; align-items: center; gap: 10px; }
.brand-logo {
  width: 34px; height: 34px; border-radius: 8px;
  background: rgba(255, 255, 255, 0.14);
  display: flex; align-items: center; justify-content: center;
  font-weight: 800; font-size: 16px;
}
.brand-name { font-size: 15px; font-weight: 700; letter-spacing: 0.5px; }
.brand-sub { font-size: 11px; color: rgba(255, 255, 255, 0.55); }
.nav-group { padding: 8px 22px; font-size: 11px; color: rgba(255, 255, 255, 0.45); letter-spacing: 1px; }
.nav-item {
  display: flex; align-items: center; gap: 10px;
  padding: 11px 16px; margin: 2px 10px; border-radius: 8px;
  color: rgba(255, 255, 255, 0.78); text-decoration: none; font-size: 14px;
  transition: background 0.15s, color 0.15s;
}
.nav-item:hover { background: rgba(255, 255, 255, 0.08); color: #fff; }
.nav-item.active { background: rgba(255, 255, 255, 0.16); color: #fff; font-weight: 600; }
.nav-badge {
  margin-left: auto; background: var(--red); color: #fff;
  font-size: 11px; border-radius: 10px; padding: 0 7px; line-height: 18px;
}
.sidebar-foot {
  margin-top: auto; padding: 14px 16px;
  border-top: 1px solid rgba(255, 255, 255, 0.1);
  font-size: 12px; color: rgba(255, 255, 255, 0.6);
}
.main { flex: 1; margin-left: 224px; display: flex; flex-direction: column; min-width: 0; }
.topbar {
  height: 60px; background: #fff; border-bottom: 1px solid var(--line);
  display: flex; align-items: center; padding: 0 24px; gap: 12px;
  position: sticky; top: 0; z-index: 10;
}
.topbar-title { font-size: 16px; font-weight: 700; }
.topbar-crumb { color: var(--ink-3); font-size: 13px; }
.topbar-right { margin-left: auto; }
.topbar-user { display: flex; align-items: center; gap: 8px; cursor: pointer; color: var(--ink-2); font-size: 13px; }
.topbar-avatar {
  width: 30px; height: 30px; border-radius: 50%;
  background: var(--brand); color: #fff;
  display: flex; align-items: center; justify-content: center; font-weight: 700;
}
.content { padding: 24px; }
</style>
