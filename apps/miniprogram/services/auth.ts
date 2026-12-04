import type { ApiResult, SessionIdentity } from './auth-contract';
import { isSessionIdentity } from './auth-contract';

export interface LoginOptions {
  force?: boolean;
}

let cachedSession: SessionIdentity | null = null;
let pendingLogin: Promise<SessionIdentity> | null = null;

export function getCachedSession(): SessionIdentity | null {
  return cachedSession;
}

export function login(options: LoginOptions = {}): Promise<SessionIdentity> {
  if (!options.force && cachedSession) {
    return Promise.resolve(cachedSession);
  }

  if (!options.force && pendingLogin) {
    return pendingLogin;
  }

  const request = requestLogin();
  pendingLogin = request;

  return request
    .then((session) => {
      cachedSession = session;
      return session;
    })
    .catch((error: unknown) => {
      cachedSession = null;
      throw error;
    })
    .finally(() => {
      if (pendingLogin === request) {
        pendingLogin = null;
      }
    });
}

async function requestLogin(): Promise<SessionIdentity> {
  const response = await wx.cloud.callFunction({
    name: 'auth',
    data: { action: 'login' },
  });
  const result = response.result as ApiResult<SessionIdentity> | undefined;

  if (!result || !result.ok) {
    const message = result && !result.ok ? result.error.message : '登录失败';
    throw new Error(message);
  }

  if (!isSessionIdentity(result.data)) {
    throw new Error('登录响应格式不正确');
  }

  return result.data;
}
