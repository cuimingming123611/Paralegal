import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import { api, TOKEN_KEY } from '@/api/http';
import type { Account, AdminRole } from '@/api/types';

export const useAuthStore = defineStore('auth', () => {
  const token = ref(localStorage.getItem(TOKEN_KEY) || '');
  const account = ref<Account | null>(null);

  const role = computed<AdminRole | null>(() => account.value?.role ?? null);
  const can = (...roles: AdminRole[]) => !!role.value && roles.includes(role.value);

  async function login(username: string, password: string) {
    const res = await api.post<{ token: string; account: Account }>('/auth/login', { username, password });
    token.value = res.token;
    account.value = res.account;
    localStorage.setItem(TOKEN_KEY, res.token);
  }

  async function fetchMe() {
    account.value = await api.get<Account>('/auth/me');
  }

  function logout() {
    token.value = '';
    account.value = null;
    localStorage.removeItem(TOKEN_KEY);
  }

  return { token, account, role, can, login, fetchMe, logout };
});
