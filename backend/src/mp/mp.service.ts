import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Lawyer } from '@prisma/client';
import { maskPhone } from '../common/crypto';
import { PrismaService } from '../prisma/prisma.service';

const LAWYER_PUBLIC_SELECT = {
  id: true,
  name: true,
  phone: true,
  firm: true,
  city: true,
  years: true,
  field: true,
  intro: true,
  photoUrl: true,
  photoData: true,
  updatedAt: true,
  accept: true,
  verified: true,
  status: true,
} as const;

@Injectable()
export class MpService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  devEnabled() {
    return this.config.get<string>('MP_DEV_LOGIN') === 'true' && process.env.NODE_ENV !== 'production';
  }

  async publicLawyer(id: string) {
    const lawyer = await this.prisma.lawyer.findUnique({ where: { id }, select: LAWYER_PUBLIC_SELECT });
    if (!lawyer || lawyer.status === 'disabled') throw new NotFoundException('个人主页不存在');
    const caseTypes = await this.caseTypesOf(lawyer.accept);
    const { photoData, updatedAt, ...rest } = lawyer;
    return { ...rest, phone: lawyer.phone || '', photoUrl: visiblePhotoUrl(lawyer.id, photoData, updatedAt, lawyer.photoUrl), caseTypes };
  }

  async lawyerPhoto(id: string): Promise<{ type: string; body: Buffer } | null> {
    const lawyer = await this.prisma.lawyer.findUnique({ where: { id }, select: { photoData: true, status: true } });
    if (!lawyer || lawyer.status === 'disabled' || !lawyer.photoData) return null;
    const matched = /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=\s]+)$/.exec(lawyer.photoData);
    if (!matched) return null;
    const kind = matched[1] === 'jpg' ? 'jpeg' : matched[1];
    return { type: `image/${kind}`, body: Buffer.from(matched[2].replace(/\s/g, ''), 'base64') };
  }

  async caseTypesOf(ids: string[]) {
    if (!ids.length) return [];
    const rows = await this.prisma.caseType.findMany({
      where: { id: { in: ids }, enabled: true },
      orderBy: [{ sort: 'asc' }, { createdAt: 'asc' }],
      select: { id: true, name: true, icon: true, color: true, desc: true, guide: true, fields: true },
    });
    const order = new Map(ids.map((id, i) => [id, i]));
    return rows.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
  }

  async enabledCaseTypes() {
    return this.prisma.caseType.findMany({
      where: { enabled: true },
      orderBy: [{ sort: 'asc' }, { createdAt: 'asc' }],
      select: { id: true, name: true, icon: true, color: true, desc: true },
    });
  }

  /** 当前 openid 对应的可用律师；未注册或已停用时抛出 */
  async requireLawyer(openid: string): Promise<Lawyer> {
    const lawyer = await this.prisma.lawyer.findUnique({ where: { openid } });
    if (!lawyer) throw new ForbiddenException('请先填写个人资料');
    if (lawyer.status === 'disabled') throw new ForbiddenException('账号已停用，请联系管理员');
    return lawyer;
  }

  clientLeadView(
    lead: {
      id: string;
      leadNo: string;
      caseName: string;
      status: string;
      description: string;
      summary: unknown;
      formAnswers: unknown;
      followupQA: unknown;
      submittedAt: Date;
      lawyer: { id: string; name: string; firm: string } | null;
    },
    formAnswers?: unknown,
  ) {
    const summary = (lead.summary ?? null) as Record<string, unknown> | null;
    const overview = summary ? { ...summary } : null;
    if (overview) {
      delete overview.conclusion;
      delete overview.advice;
    }
    return {
      id: lead.id,
      leadNo: lead.leadNo,
      caseName: lead.caseName,
      status: lead.status,
      description: lead.description,
      oneLine: (typeof overview?.one_line === 'string' && overview.one_line) || lead.description.slice(0, 60),
      summary: summary ? overview : null,
      formAnswers: formAnswers ?? lead.formAnswers,
      followupQA: lead.followupQA,
      lawyer: lead.lawyer,
      submittedAt: lead.submittedAt,
    };
  }

  lawyerLeadBrief(lead: {
    id: string;
    leadNo: string;
    name: string;
    phone: string;
    caseName: string;
    channel: string;
    status: string;
    unread: boolean;
    description: string;
    summary: unknown;
    submittedAt: Date;
  }) {
    const summary = (lead.summary ?? {}) as { one_line?: string };
    return {
      id: lead.id,
      leadNo: lead.leadNo,
      name: lead.name,
      phone: maskPhone(lead.phone),
      caseName: lead.caseName,
      channel: displayChannel(lead.channel),
      status: lead.status,
      unread: lead.unread,
      oneLine: summary.one_line || lead.description.slice(0, 60),
      submittedAt: lead.submittedAt,
    };
  }
}

function displayChannel(channel: string) {
  return !channel || channel === '律师主页' ? '个人主页' : channel;
}

export function visiblePhotoUrl(id: string, photoData: string, updatedAt: Date, fallback: string) {
  if (!photoData) return fallback || '';
  return `/mp/catalog/lawyers/${id}/photo?v=${updatedAt.getTime()}`;
}
