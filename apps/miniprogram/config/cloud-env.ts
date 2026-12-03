/**
 * CloudBase PostgreSQL 环境 ID。
 * 环境 ID 不是密钥；AppSecret、数据库密码和 AI Key 不得写入此文件。
 */
export const CLOUD_ENV_ID = 'related-locust-d3gmlhtu4538143ea';

export function hasCloudEnvId(): boolean {
  return CLOUD_ENV_ID.length > 0 && !CLOUD_ENV_ID.startsWith('REPLACE_');
}