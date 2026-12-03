/**
 * 创建 CloudBase PostgreSQL 环境后替换此值。
 * 不要在此文件中保存 AppSecret、数据库密码或其他密钥。
 */
export const CLOUD_ENV_ID = 'REPLACE_WITH_CLOUDBASE_POSTGRESQL_ENV_ID';

export function hasCloudEnvId(): boolean {
  return CLOUD_ENV_ID.startsWith('pg-') || CLOUD_ENV_ID.startsWith('cloud');
}