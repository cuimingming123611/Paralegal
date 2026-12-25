import { BadRequestException, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as qiniu from 'qiniu';
import { MAX_ATTACHMENT_SIZE } from '../common/attachment.config';

const REGION_ZONES: Record<string, qiniu.conf.Zone> = {
  z0: qiniu.zone.Zone_z0,
  z1: qiniu.zone.Zone_z1,
  z2: qiniu.zone.Zone_z2,
  na0: qiniu.zone.Zone_na0,
  as0: qiniu.zone.Zone_as0,
};

const REGION_UPLOAD_HOSTS: Record<string, string> = {
  z0: 'https://up.qiniup.com',
  z1: 'https://up-z1.qiniup.com',
  z2: 'https://up-z2.qiniup.com',
  na0: 'https://up-na0.qiniup.com',
  as0: 'https://up-as0.qiniup.com',
};

/** 七牛 Kodo 封装。文件本体存放在对象存储，数据库只保存 key 与元数据。 */
@Injectable()
export class QiniuService {
  private readonly logger = new Logger(QiniuService.name);

  constructor(private readonly config: ConfigService) {}

  configured() {
    return !!(
      this.config.get<string>('QINIU_ACCESS_KEY') &&
      this.config.get<string>('QINIU_SECRET_KEY') &&
      this.config.get<string>('QINIU_BUCKET') &&
      this.config.get<string>('QINIU_DOMAIN')
    );
  }

  private require<T>(value: T | undefined | null, name: string): T {
    if (!value) throw new ServiceUnavailableException(`七牛云存储未配置（缺少 ${name}）`);
    return value;
  }

  private accessKey() {
    return this.require(this.config.get<string>('QINIU_ACCESS_KEY'), 'QINIU_ACCESS_KEY');
  }

  private secretKey() {
    return this.require(this.config.get<string>('QINIU_SECRET_KEY'), 'QINIU_SECRET_KEY');
  }

  private bucket() {
    return this.require(this.config.get<string>('QINIU_BUCKET'), 'QINIU_BUCKET');
  }

  domain() {
    return this.require(this.config.get<string>('QINIU_DOMAIN'), 'QINIU_DOMAIN').replace(/\/+$/, '');
  }

  private region() {
    return (this.config.get<string>('QINIU_REGION') || 'z0').toLowerCase();
  }

  private isPrivate() {
    return String(this.config.get<string>('QINIU_PRIVATE') || 'false').toLowerCase() === 'true';
  }

  private mac() {
    return new qiniu.auth.digest.Mac(this.accessKey(), this.secretKey());
  }

  private conf() {
    const config = new qiniu.conf.Config();
    config.useHttpsDomain = true;
    config.zone = REGION_ZONES[this.region()] || qiniu.zone.Zone_z0;
    return config;
  }

  private manager() {
    return new qiniu.rs.BucketManager(this.mac(), this.conf());
  }

  /** 小程序直传用的上传地址（HTTPS，可配置到微信 uploadFile 合法域名） */
  uploadHost() {
    return (
      this.config.get<string>('QINIU_UPLOAD_HOST') || REGION_UPLOAD_HOSTS[this.region()] || REGION_UPLOAD_HOSTS.z0
    ).replace(/\/+$/, '');
  }

  tokenTtl() {
    const ttl = Number(this.config.get<string>('QINIU_TOKEN_TTL') || 600);
    return Number.isFinite(ttl) && ttl > 0 ? Math.min(ttl, 3600) : 600;
  }

  downloadTtl() {
    const ttl = Number(this.config.get<string>('QINIU_DOWNLOAD_TTL') || 1800);
    return Number.isFinite(ttl) && ttl > 0 ? Math.min(ttl, 24 * 3600) : 1800;
  }

  /** 仅允许上传到指定 key，不可覆盖，并限制单文件大小 */
  uploadToken(key: string) {
    const policy = new qiniu.rs.PutPolicy({
      scope: `${this.bucket()}:${key}`,
      expires: this.tokenTtl(),
      insertOnly: 1,
      fsizeLimit: MAX_ATTACHMENT_SIZE,
    });
    return policy.uploadToken(this.mac());
  }

  async stat(key: string): Promise<{ size: number; hash: string } | null> {
    const res = await this.manager().stat(this.bucket(), key);
    if (res.resp.statusCode === 612) return null;
    if (res.resp.statusCode !== 200) {
      this.logger.warn(`七牛 stat 失败：${res.resp.statusCode} ${JSON.stringify(res.data).slice(0, 200)}`);
      throw new BadRequestException('附件存储校验失败，请稍后重试');
    }
    const data = res.data as { fsize?: number; hash?: string };
    return { size: Number(data.fsize) || 0, hash: String(data.hash || '') };
  }

  async remove(key: string) {
    try {
      const res = await this.manager().delete(this.bucket(), key);
      if (res.resp.statusCode !== 200 && res.resp.statusCode !== 612) {
        this.logger.warn(`七牛删除失败：${key} ${res.resp.statusCode}`);
      }
    } catch (e) {
      this.logger.warn(`七牛删除异常：${key} ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  /** 后端读取/代理下载用的地址。私有空间带短期下载签名 */
  downloadUrl(key: string) {
    const domain = this.domain();
    if (this.isPrivate()) {
      const deadline = Math.floor(Date.now() / 1000) + this.downloadTtl();
      return this.manager().privateDownloadUrl(domain, key, deadline);
    }
    return this.manager().publicDownloadUrl(domain, key);
  }

  /** 是否直接把七牛域名交给前端（需要 HTTPS，否则小程序正式版不可用） */
  directDownloadEnabled() {
    const mode = String(this.config.get<string>('QINIU_DOWNLOAD_MODE') || 'auto').toLowerCase();
    if (mode === 'proxy') return false;
    if (mode === 'direct') return true;
    return this.domain().startsWith('https://');
  }

  directDownloadUrl(key: string, name?: string) {
    const base = this.downloadUrl(key);
    if (!name) return base;
    return `${base}${base.includes('?') ? '&' : '?'}attname=${encodeURIComponent(name)}`;
  }
}
