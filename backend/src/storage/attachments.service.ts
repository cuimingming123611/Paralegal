import { BadRequestException, Injectable, Logger, NotFoundException, OnModuleDestroy, OnModuleInit, UnauthorizedException } from '@nestjs/common';import { JwtService } from '@nestjs/jwt';
import { randomBytes } from 'crypto';
import {
  IMAGE_EXTENSIONS,
  MAX_ATTACHMENT_COUNT,
  MAX_ATTACHMENT_SIZE,
  MIME_BY_EXT,
  allowedExtensions,
  cleanFileName,
  extOfName,
} from '../common/attachment.config';
import {
  AttachmentFileView,
  CaseFieldShape,
  StoredFormAnswer,
  asCaseFields,
} from '../common/attachment.types';
import { PrismaService } from '../prisma/prisma.service';
import { QiniuService } from './qiniu.service';

export interface TicketInput {
  caseTypeId: string;
  fieldId: string;
  name: string;
  size: number;
}

export interface IncomingAnswer {
  fieldId?: string;
  label: string;
  value: string;
  files?: { id?: string }[];
}

interface PreparedFile {
  id: string;
  name: string;
  ext: string;
  size: number;
}

function isImageExt(ext: string) {
  return IMAGE_EXTENSIONS.has(ext);
}

function fieldMaxCount(field: CaseFieldShape) {
  const raw = Number(field.maxCount);
  if (!Number.isFinite(raw) || raw < 1) return 1;
  return Math.min(Math.floor(raw), MAX_ATTACHMENT_COUNT);
}

function summarizeFiles(names: string[]) {
  if (!names.length) return '';
  const head = names.slice(0, 3).join('、');
  return `已上传 ${names.length} 个附件：${head}${names.length > 3 ? ' 等' : ''}`;
}

/** 附件业务：上传凭证、上传确认、绑定线索、生成访问链接 */
@Injectable()
export class AttachmentsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(AttachmentsService.name);
  private timer: NodeJS.Timeout | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly qiniu: QiniuService,
    private readonly jwt: JwtService,
  ) {}

  onModuleInit() {
    // 每 6 小时清理一次超过 48 小时仍未绑定线索的孤儿附件，避免占用空间
    this.timer = setInterval(() => {
      this.cleanupOrphans().catch((e) => this.logger.warn(`清理孤儿附件失败：${e instanceof Error ? e.message : String(e)}`));
    }, 6 * 3600 * 1000);
    this.timer.unref?.();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  /** 未绑定线索的附件：pending 超过凭证有效期、uploaded 超过 48 小时都清理掉 */
  async cleanupOrphans() {
    if (!this.qiniu.configured()) return 0;
    const pendingCutoff = new Date(Date.now() - this.qiniu.tokenTtl() * 1000);
    const uploadedCutoff = new Date(Date.now() - 48 * 3600 * 1000);
    const stale = await this.prisma.attachment.findMany({
      where: {
        leadId: null,
        OR: [
          { status: 'pending', createdAt: { lt: pendingCutoff } },
          { status: 'uploaded', createdAt: { lt: uploadedCutoff } },
        ],
      },
      select: { id: true, storageKey: true },
      take: 200,
    });
    for (const row of stale) {
      await this.qiniu.remove(row.storageKey);
      await this.prisma.attachment.delete({ where: { id: row.id } }).catch(() => undefined);
    }
    if (stale.length) this.logger.log(`已清理 ${stale.length} 个未提交的附件`);
    return stale.length;
  }

  /** 申请七牛直传凭证，返回给小程序 wx.uploadFile 使用 */
  async createTicket(openid: string, dto: TicketInput) {
    const caseType = await this.prisma.caseType.findUnique({
      where: { id: dto.caseTypeId },
      select: { id: true, enabled: true, fields: true },
    });
    if (!caseType || !caseType.enabled) throw new BadRequestException('案件类型不存在或已停用');
    const field = asCaseFields(caseType.fields).find((f) => f.id === dto.fieldId && f.type === 'attachment');
    if (!field) throw new BadRequestException('附件字段不存在');

    const ext = extOfName(dto.name);
    const allowed = allowedExtensions(field.formats);
    if (!ext || !allowed.includes(ext)) {
      throw new BadRequestException(`该字段仅支持 ${allowed.join(' / ').toUpperCase()} 格式`);
    }
    const size = Number(dto.size);
    if (!Number.isFinite(size) || size <= 0) throw new BadRequestException('文件大小无效');
    if (size > MAX_ATTACHMENT_SIZE) {
      throw new BadRequestException(`单个附件请小于 ${MAX_ATTACHMENT_SIZE / 1024 / 1024}MB`);
    }

    const maxCount = fieldMaxCount(field);
    await this.reapStalePending(openid, caseType.id, field.id);
    if ((await this.activeCount(openid, caseType.id, field.id)) >= maxCount) {
      throw new BadRequestException(`该字段最多上传 ${maxCount} 个附件`);
    }

    const name = cleanFileName(dto.name, ext);
    const mime = MIME_BY_EXT[ext] || 'application/octet-stream';
    const storageKey = `lead/${caseType.id}/${randomBytes(16).toString('hex')}.${ext}`;
    const row = await this.prisma.attachment.create({
      data: {
        ownerOpenid: openid,
        caseTypeId: caseType.id,
        fieldId: field.id,
        name,
        ext,
        mime,
        size,
        storageKey,
        hash: '',
        status: 'pending',
      },
    });
    return {
      id: row.id,
      key: storageKey,
      host: this.qiniu.uploadHost(),
      token: this.qiniu.uploadToken(storageKey),
      expiresIn: this.qiniu.tokenTtl(),
      fieldId: field.id,
      fieldLabel: field.label,
      maxCount,
      name,
      ext,
      size,
      mime,
    };
  }

  /** 上传凭证已过期的草稿附件不会再有合法上传，直接清理 */
  private async reapStalePending(openid: string, caseTypeId: string, fieldId: string) {
    const cutoff = new Date(Date.now() - this.qiniu.tokenTtl() * 1000);
    await this.prisma.attachment
      .deleteMany({
        where: {
          ownerOpenid: openid,
          caseTypeId,
          fieldId,
          status: 'pending',
          leadId: null,
          createdAt: { lt: cutoff },
        },
      })
      .catch(() => undefined);
  }

  /**
   * 同一字段占用名额的附件数：
   * - uploaded：已上传、尚未提交，24 小时内有效
   * - pending：凭证仍在有效期内，上传可能正在进行
   */
  private async activeCount(openid: string, caseTypeId: string, fieldId: string, excludeId?: string) {
    const tokenCutoff = new Date(Date.now() - this.qiniu.tokenTtl() * 1000);
    const dayCutoff = new Date(Date.now() - 24 * 3600 * 1000);
    return this.prisma.attachment.count({
      where: {
        ownerOpenid: openid,
        caseTypeId,
        fieldId,
        leadId: null,
        ...(excludeId ? { id: { not: excludeId } } : {}),
        OR: [
          { status: 'uploaded', createdAt: { gte: dayCutoff } },
          { status: 'pending', createdAt: { gte: tokenCutoff } },
        ],
      },
    });
  }

  /** 小程序直传完成后调用：用七牛 stat 核对文件确实存在 */
  async completeUpload(openid: string, id: string) {
    const row = await this.prisma.attachment.findUnique({ where: { id } });
    if (!row || row.ownerOpenid !== openid) throw new NotFoundException('附件不存在');
    if (row.status === 'bound' || row.leadId) throw new BadRequestException('附件已提交，不能再修改');
    if (row.status === 'pending') {
      const caseType = await this.prisma.caseType.findUnique({
        where: { id: row.caseTypeId },
        select: { fields: true },
      });
      const field = asCaseFields(caseType?.fields).find((f) => f.id === row.fieldId);
      const maxCount = field ? fieldMaxCount(field) : 1;
      if ((await this.activeCount(openid, row.caseTypeId, row.fieldId, row.id)) >= maxCount) {
        await this.qiniu.remove(row.storageKey);
        await this.prisma.attachment.delete({ where: { id: row.id } }).catch(() => undefined);
        throw new BadRequestException(`该字段最多上传 ${maxCount} 个附件`);
      }
      const stat = await this.qiniu.stat(row.storageKey);
      if (!stat) throw new BadRequestException('附件尚未上传成功，请重试');
      if (stat.size <= 0 || stat.size > MAX_ATTACHMENT_SIZE) {
        await this.qiniu.remove(row.storageKey);
        await this.prisma.attachment.delete({ where: { id: row.id } }).catch(() => undefined);
        throw new BadRequestException(`单个附件请小于 ${MAX_ATTACHMENT_SIZE / 1024 / 1024}MB`);
      }
      await this.prisma.attachment.update({
        where: { id: row.id },
        data: { status: 'uploaded', size: stat.size, hash: stat.hash },
      });
      row.status = 'uploaded';
      row.size = stat.size;
    }
    return {
      id: row.id,
      fieldId: row.fieldId,
      name: row.name,
      ext: row.ext,
      size: row.size,
      isImage: isImageExt(row.ext),
    };
  }

  /** 用户移除尚未提交的附件 */
  async discard(openid: string, id: string) {
    const row = await this.prisma.attachment.findUnique({ where: { id } });
    if (!row || row.ownerOpenid !== openid) throw new NotFoundException('附件不存在');
    if (row.status === 'bound' || row.leadId) throw new BadRequestException('附件已提交，不能删除');
    await this.qiniu.remove(row.storageKey);
    await this.prisma.attachment.delete({ where: { id: row.id } }).catch(() => undefined);
    return { ok: true };
  }

  /** 提交线索前校验附件归属、数量、格式，并整理写入 formAnswers 的结构 */
  async prepareAnswers(
    openid: string,
    caseType: { id: string; fields: unknown },
    incoming: IncomingAnswer[],
  ) {
    const fields = asCaseFields(caseType.fields);
    const attachmentFields = fields.filter((f) => f.type === 'attachment');
    if (!attachmentFields.length) {
      return {
        answers: incoming.map((a) => ({ ...(a.fieldId ? { fieldId: a.fieldId } : {}), label: a.label, value: a.value })),
        attachmentIds: [] as string[],
      };
    }
    const byId = new Map(attachmentFields.map((f) => [f.id, f]));
    const byLabel = new Map(attachmentFields.map((f) => [f.label, f]));

    const fileIdsByField = new Map<string, string[]>();
    for (const a of incoming) {
      const field = a.fieldId ? byId.get(a.fieldId) : byLabel.get(a.label);
      if (!field) {
        if (a.files?.length) throw new BadRequestException('存在无效的附件字段');
        continue;
      }
      const list = fileIdsByField.get(field.id) ?? [];
      for (const f of a.files ?? []) {
        const fid = String(f.id || '').trim();
        if (fid && !list.includes(fid)) list.push(fid);
      }
      fileIdsByField.set(field.id, list);
    }

    const prepared = new Map<string, PreparedFile[]>();
    const attachmentIds: string[] = [];
    for (const field of attachmentFields) {
      const ids = fileIdsByField.get(field.id) ?? [];
      const maxCount = fieldMaxCount(field);
      if (ids.length > maxCount) throw new BadRequestException(`「${field.label}」最多上传 ${maxCount} 个附件`);
      if (!ids.length) {
        if (field.required) throw new BadRequestException(`请上传「${field.label}」`);
        continue;
      }
      const rows = await this.prisma.attachment.findMany({ where: { id: { in: ids } } });
      const found = new Map(rows.map((r) => [r.id, r]));
      const files: PreparedFile[] = [];
      for (const id of ids) {
        const row = found.get(id);
        if (!row || row.ownerOpenid !== openid) throw new BadRequestException('附件不存在或已失效，请重新上传');
        if (row.status !== 'uploaded' || row.leadId) {
          throw new BadRequestException('附件尚未上传完成或已提交，请重新上传');
        }
        if (row.caseTypeId !== caseType.id || row.fieldId !== field.id) {
          throw new BadRequestException('附件与当前表单不匹配，请重新上传');
        }
        if (attachmentIds.includes(row.id)) throw new BadRequestException('同一个附件不能重复提交');
        attachmentIds.push(row.id);
        files.push({ id: row.id, name: row.name, ext: row.ext, size: row.size });
      }
      prepared.set(field.id, files);
    }

    const answers: StoredFormAnswer[] = [];
    for (const a of incoming) {
      const field = a.fieldId ? byId.get(a.fieldId) : byLabel.get(a.label);
      if (!field) {
        answers.push({ ...(a.fieldId ? { fieldId: a.fieldId } : {}), label: a.label, value: a.value });
        continue;
      }
      const files = prepared.get(field.id);
      if (!files?.length) continue;
      answers.push({
        fieldId: field.id,
        label: field.label,
        value: summarizeFiles(files.map((f) => f.name)),
        files,
      });
    }
    return { answers, attachmentIds };
  }

  /** 线索创建成功后把附件绑定到线索 */
  async bindToLead(ids: string[], leadId: string) {
    if (!ids.length) return;
    const res = await this.prisma.attachment.updateMany({
      where: { id: { in: ids }, status: 'uploaded', leadId: null },
      data: { leadId, status: 'bound' },
    });
    if (res.count !== ids.length) throw new BadRequestException('附件已失效，请重新上传后再提交');
  }

  /** 给 formAnswers 中的附件补上可访问链接。scope 决定走小程序还是后台的代理接口 */
  async decorateAnswers(formAnswers: unknown, opts: { allowFiles: boolean; scope?: 'mp' | 'admin' }) {
    const scope = opts.scope ?? 'mp';
    const list = Array.isArray(formAnswers) ? (formAnswers as StoredFormAnswer[]) : [];
    const ids = new Set<string>();
    for (const a of list) for (const f of a.files ?? []) if (f?.id) ids.add(f.id);
    const rows = ids.size
      ? await this.prisma.attachment.findMany({
          where: { id: { in: [...ids] } },
          select: { id: true, storageKey: true, name: true, ext: true, size: true },
        })
      : [];
    const rowById = new Map(rows.map((r) => [r.id, r]));
    return list.map((a) => {
      if (!a.files?.length) return a;
      const files: AttachmentFileView[] = a.files.map((f) => {
        const row = rowById.get(f.id);
        const ext = (row?.ext || f.ext || '').toLowerCase();
        const base = {
          id: f.id,
          name: row?.name || f.name || '',
          ext,
          size: row?.size ?? f.size ?? 0,
          isImage: isImageExt(ext),
        };
        if (!opts.allowFiles || !row) return { ...base, restricted: true };
        return { ...base, ...this.accessUrls(scope, row.id, row.storageKey, base.name) };
      });
      return { ...a, files };
    });
  }

  private accessUrls(scope: 'mp' | 'admin', id: string, storageKey: string, name: string) {
    if (!this.qiniu.configured()) return {};
    if (this.qiniu.directDownloadEnabled()) {
      return {
        url: this.qiniu.directDownloadUrl(storageKey),
        downloadUrl: this.qiniu.directDownloadUrl(storageKey, name),
      };
    }
    const token = this.jwt.sign({ typ: 'att', scp: scope, aid: id }, { expiresIn: this.qiniu.downloadTtl() });
    const path = `/${scope}/attachments/${encodeURIComponent(id)}/content?token=${encodeURIComponent(token)}`;
    return { url: path, downloadUrl: `${path}&dl=1` };
  }

  /** 校验访问链接并返回附件元信息，供内容代理使用。scope 用于拒绝跨端链接 */
  async openContent(id: string, token: string | undefined, scope: 'mp' | 'admin') {
    if (!token) throw new UnauthorizedException('缺少访问凭证');
    let payload: { typ?: string; scp?: string; aid?: string };
    try {
      payload = this.jwt.verify(token);
    } catch {
      throw new UnauthorizedException('访问链接已过期，请刷新页面');
    }
    if (payload.typ !== 'att' || payload.aid !== id || payload.scp !== scope) {
      throw new UnauthorizedException('访问链接无效');
    }
    const row = await this.prisma.attachment.findUnique({ where: { id } });
    if (!row) throw new NotFoundException('附件不存在');
    return {
      type: MIME_BY_EXT[row.ext] || 'application/octet-stream',
      name: row.name,
      ext: row.ext,
      size: row.size,
      url: this.qiniu.downloadUrl(row.storageKey),
    };
  }
}
