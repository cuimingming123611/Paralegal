import type { ApiResult, SessionIdentity } from './auth-contract';
import { isSessionIdentity } from './auth-contract';

export async function login(): Promise<SessionIdentity> {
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