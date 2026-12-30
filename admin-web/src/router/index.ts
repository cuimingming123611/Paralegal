import { createRouter, createWebHashHistory, type RouteRecordRaw } from 'vue-router';
import type { AdminRole } from '@/api/types';
import { useAuthStore } from '@/stores/auth';
import { BRAND_NAME } from '@/config';

declare module 'vue-router' {
  interface RouteMeta {
    title?: string;
    desc?: string;
    group?: string;
    icon?: string;
    roles?: AdminRole[];
    public?: boolean;
  }
}

const ALL: AdminRole[] = ['superadmin', 'operator', 'finance'];
const OPS: AdminRole[] = ['superadmin', 'operator'];

export const menuRoutes: RouteRecordRaw[] = [
  { path: 'dashboard', name: 'dashboard', component: () => import('@/views/Dashboard.vue'), meta: { title: '仪表盘', desc: '经营数据概览', group: '总览', icon: 'DataBoard', roles: ALL } },
  { path: 'lawyers', name: 'lawyers', component: () => import('@/views/Lawyers.vue'), meta: { title: '律师管理', desc: '查看律师注册信息与审核', group: '业务设置', icon: 'User', roles: OPS } },
  { path: 'case-types', name: 'caseTypes', component: () => import('@/views/case-types/CaseTypes.vue'), meta: { title: '案件类型管理', desc: '配置案件分类、字段与采集方式', group: '业务设置', icon: 'Document', roles: OPS } },
  { path: 'agents', name: 'agents', component: () => import('@/views/Agents.vue'), meta: { title: '智能体管理', desc: '配置各类案件的 AI 提示词与模型', group: '业务设置', icon: 'MagicStick', roles: OPS } },
  { path: 'models', name: 'models', component: () => import('@/views/Models.vue'), meta: { title: '模型管理', desc: '配置可用模型与 API Key', group: '业务设置', icon: 'Cpu', roles: OPS } },
  { path: 'leads', name: 'leads', component: () => import('@/views/leads/Leads.vue'), meta: { title: '线索管理', desc: '记录线索、用户回复与 AI 分析', group: '业务管理', icon: 'Tickets', roles: ALL } },
  { path: 'clients', name: 'clients', component: () => import('@/views/Clients.vue'), meta: { title: '客户管理', desc: '查看小程序咨询客户，并可删除', group: '业务管理', icon: 'UserFilled', roles: OPS } },
  { path: 'accounts', name: 'accounts', component: () => import('@/views/Accounts.vue'), meta: { title: '系统账号', desc: '管理系统后台账号与权限', group: '系统设置', icon: 'Lock', roles: ['superadmin'] } },
];

const routes: RouteRecordRaw[] = [
  { path: '/login', name: 'login', component: () => import('@/views/Login.vue'), meta: { public: true, title: '登录' } },
  {
    path: '/',
    component: () => import('@/layouts/AdminLayout.vue'),
    redirect: '/dashboard',
    children: menuRoutes,
  },
  { path: '/:pathMatch(.*)*', redirect: '/dashboard' },
];

const router = createRouter({ history: createWebHashHistory(), routes });

router.beforeEach(async (to) => {
  const auth = useAuthStore();
  if (to.meta.public) return true;
  if (!auth.token) return { name: 'login', query: { redirect: to.fullPath } };
  if (!auth.account) {
    try {
      await auth.fetchMe();
    } catch {
      auth.logout();
      return { name: 'login' };
    }
  }
  if (to.meta.roles && !auth.can(...to.meta.roles)) return { name: 'dashboard' };
  return true;
});

router.afterEach((to) => {
  document.title = `${to.meta.title ? to.meta.title + ' · ' : ''}${BRAND_NAME}管理后台`;
});

export default router;
