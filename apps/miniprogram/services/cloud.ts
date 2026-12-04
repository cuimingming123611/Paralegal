import { CLOUD_ENV_ID, hasCloudEnvId } from '../config/cloud-env';

let initialized = false;

export function initCloud(): boolean {
  if (initialized) {
    return true;
  }

  if (!hasCloudEnvId()) {
    console.warn('[cloud] CloudBase PostgreSQL 环境 ID 尚未配置');
    return false;
  }

  wx.cloud.init({
    env: CLOUD_ENV_ID,
    traceUser: true,
  });
  initialized = true;
  return true;
}