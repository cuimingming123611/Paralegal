import axios, { AxiosError, AxiosRequestConfig } from 'axios';
import { ElMessage } from 'element-plus';

export const TOKEN_KEY = 'lst_admin_token';

/** 后端返回的文件/附件相对地址需要拼上 API 根路径，后台静态站点与接口不一定同源 */
export function apiAssetUrl(url?: string): string {
  if (!url) return '';
  if (/^https?:\/\//.test(url) || url.startsWith('data:')) return url;
  return (import.meta.env.VITE_API_BASE || '') + url;
}

const http = axios.create({
  baseURL: (import.meta.env.VITE_API_BASE || '') + '/admin',
  timeout: 30000,
});

http.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

let onUnauthorized: () => void = () => {};
export function setUnauthorizedHandler(fn: () => void) {
  onUnauthorized = fn;
}

http.interceptors.response.use(
  (res) => res.data,
  (err: AxiosError<{ message?: string | string[] }>) => {
    const status = err.response?.status;
    const raw = err.response?.data?.message;
    const message = (Array.isArray(raw) ? raw[0] : raw) || (status ? `请求失败（${status}）` : '网络异常，请检查服务是否启动');
    const isLogin = err.config?.url?.includes('/auth/login');
    if (status === 401 && !isLogin) {
      onUnauthorized();
    }
    ElMessage.error(message);
    return Promise.reject(err);
  },
);

export const api = {
  get: <T>(url: string, params?: object) => http.get<unknown, T>(url, { params }),
  post: <T>(url: string, data?: object, config?: AxiosRequestConfig) => http.post<unknown, T>(url, data, config),
  put: <T>(url: string, data?: object) => http.put<unknown, T>(url, data),
  patch: <T>(url: string, data?: object) => http.patch<unknown, T>(url, data),
  del: <T>(url: string) => http.delete<unknown, T>(url),
};

export interface SseHandlers {
  onDelta: (text: string) => void;
  onDone: (data: any) => void;
}

/** POST 并按 SSE 读取 delta / done / error 事件；signal 中止即断开，后端会同时取消模型调用 */
export async function postSse(url: string, body: object, handlers: SseHandlers, signal?: AbortSignal) {
  const token = localStorage.getItem(TOKEN_KEY);
  let res: Response;
  try {
    res = await fetch((import.meta.env.VITE_API_BASE || '') + '/admin' + url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(body),
      signal,
    });
  } catch (e) {
    if (signal?.aborted) return;
    throw fail('网络异常，请检查服务是否启动');
  }
  if (!res.ok || !res.body) {
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) onUnauthorized();
    const raw = data.message;
    throw fail((Array.isArray(raw) ? raw[0] : raw) || `请求失败（${res.status}）`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = '';
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      let idx: number;
      while ((idx = buf.indexOf('\n\n')) >= 0) {
        const block = buf.slice(0, idx);
        buf = buf.slice(idx + 2);
        const event = /^event: (.*)$/m.exec(block)?.[1];
        const data = /^data: (.*)$/m.exec(block)?.[1];
        if (!event || data === undefined) continue;
        const parsed = JSON.parse(data);
        if (event === 'delta') handlers.onDelta(parsed.text);
        else if (event === 'done') handlers.onDone(parsed);
        else if (event === 'error') throw fail(parsed.message);
      }
    }
  } catch (e) {
    if (signal?.aborted) return;
    throw e instanceof SseError ? e : fail('连接中断');
  }
}

class SseError extends Error {}
function fail(message: string) {
  ElMessage.error(message);
  return new SseError(message);
}
