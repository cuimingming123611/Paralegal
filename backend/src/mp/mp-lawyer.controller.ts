import { BadRequestException, Body, Controller, Get, Logger, NotFoundException, Param, Patch, Post, Put, Query, UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { LeadStatus } from '@prisma/client';
import { IsArray, IsIn, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { AiService } from '../ai/ai.service';
import { PrismaService } from '../prisma/prisma.service';
import { AttachmentsService } from '../storage/attachments.service';
import { CurrentMpUser, MpAuthGuard, MpPrincipal } from './mp-auth.guard';
import { MpService, visiblePhotoUrl } from './mp.service';

class LawyerProfileDto {
  @IsString() @MinLength(1, { message: '请填写姓名' }) @MaxLength(20)
  name: string;

  @Matches(/^1\d{10}$/, { message: '请输入 11 位手机号' })
  phone: string;

  @IsOptional() @IsString() @MaxLength(60) firm?: string;
  @IsOptional() @IsString() @MaxLength(20) city?: string;
  @IsOptional() @IsString() @MaxLength(20) years?: string;
  @IsOptional() @IsString() @MaxLength(60) field?: string;
  @IsOptional() @IsString() @MaxLength(2000) intro?: string;
  @IsOptional() @IsArray() @IsString({ each: true }) accept?: string[];
}

class PhotoDto {
  @IsString()
  dataUrl: string;
}

class LeadStatusDto {
  @IsIn(['submitted', 'processed'])
  status: LeadStatus;
}

@UseGuards(MpAuthGuard)
@Controller('mp/lawyer')
export class MpLawyerController {
  private readonly logger = new Logger(MpLawyerController.name);
  private wxToken = { value: '', exp: 0 };

  constructor(
    private readonly prisma: PrismaService,
    private readonly mp: MpService,
    private readonly config: ConfigService,
    private readonly ai: AiService,
    private readonly attachments: AttachmentsService,
  ) {}

  @Get('me')
  async me(@CurrentMpUser() user: MpPrincipal) {
    const lawyer = await this.prisma.lawyer.findUnique({ where: { openid: user.openid } });
    if (!lawyer) return { lawyer: null };
    return { lawyer: await this.profileView(lawyer.id) };
  }

  @Post('register')
  async register(@Body() dto: LawyerProfileDto, @CurrentMpUser() user: MpPrincipal) {
    const existing = await this.prisma.lawyer.findUnique({ where: { openid: user.openid } });
    if (existing) throw new BadRequestException('已经注册过，请直接进入工作台');
    const accept = await this.cleanAccept(dto.accept);
    const lawyer = await this.prisma.lawyer.create({
      data: { ...this.profileData(dto, accept), openid: user.openid, status: 'pending', verified: false },
    });
    return this.profileView(lawyer.id);
  }

  @Put('profile')
  async update(@Body() dto: LawyerProfileDto, @CurrentMpUser() user: MpPrincipal) {
    const lawyer = await this.mp.requireLawyer(user.openid);
    const accept = await this.cleanAccept(dto.accept);
    await this.prisma.lawyer.update({ where: { id: lawyer.id }, data: this.profileData(dto, accept) });
    return this.profileView(lawyer.id);
  }

  @Post('photo')
  async photo(@Body() dto: PhotoDto, @CurrentMpUser() user: MpPrincipal) {
    const lawyer = await this.mp.requireLawyer(user.openid);
    const matched = /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=\s]+)$/.exec(dto.dataUrl || '');
    if (!matched) throw new BadRequestException('请上传 jpg、png 或 webp 图片');
    const body = matched[2].replace(/\s/g, '');
    const buf = Buffer.from(body, 'base64');
    if (!buf.length || buf.length > 1_500_000) throw new BadRequestException('图片请小于 1.5MB');
    const kind = matched[1] === 'jpg' ? 'jpeg' : matched[1];
    const saved = await this.prisma.lawyer.update({
      where: { id: lawyer.id },
      data: { photoData: `data:image/${kind};base64,${body}`, photoUrl: `/mp/catalog/lawyers/${lawyer.id}/photo` },
      select: { updatedAt: true },
    });
    return { photoUrl: visiblePhotoUrl(lawyer.id, 'saved', saved.updatedAt, '') };
  }

  @Get('home')
  async home(@CurrentMpUser() user: MpPrincipal) {
    const lawyer = await this.mp.requireLawyer(user.openid);
    const [pending, total, recent] = await Promise.all([
      this.prisma.lead.count({ where: { lawyerId: lawyer.id, status: 'submitted' } }),
      this.prisma.lead.count({ where: { lawyerId: lawyer.id } }),
      this.prisma.lead.findMany({ where: { lawyerId: lawyer.id }, orderBy: { submittedAt: 'desc' }, take: 3 }),
    ]);
    return { lawyer: await this.profileView(lawyer.id), pending, total, recent: recent.map((l) => this.mp.lawyerLeadBrief(l)) };
  }

  @Get('leads')
  async leads(@Query('status') status: string | undefined, @CurrentMpUser() user: MpPrincipal) {
    const lawyer = await this.mp.requireLawyer(user.openid);
    if (status && status !== 'submitted' && status !== 'processed') throw new BadRequestException('状态不正确');
    const where = { lawyerId: lawyer.id, ...(status ? { status: status as LeadStatus } : {}) };
    const [items, grouped] = await Promise.all([
      this.prisma.lead.findMany({ where, orderBy: { submittedAt: 'desc' }, take: 50 }),
      this.prisma.lead.groupBy({ by: ['status'], where: { lawyerId: lawyer.id }, _count: true }),
    ]);
    const counts = { all: 0, submitted: 0, processed: 0 };
    for (const g of grouped) {
      counts[g.status] = g._count;
      counts.all += g._count;
    }
    return { items: items.map((l) => this.mp.lawyerLeadBrief(l)), counts };
  }

  @Get('leads/:id')
  async lead(@Param('id') id: string, @CurrentMpUser() user: MpPrincipal) {
    const lawyer = await this.mp.requireLawyer(user.openid);
    const lead = await this.prisma.lead.findFirst({ where: { id, lawyerId: lawyer.id } });
    if (!lead) throw new NotFoundException('线索不存在');
    if (lead.unread) await this.prisma.lead.update({ where: { id }, data: { unread: false } });
    const state = analysisState(lead);
    const channel = !lead.channel || lead.channel === '律师主页' ? '个人主页' : lead.channel;
    const formAnswers = await this.attachments.decorateAnswers(lead.formAnswers, { allowFiles: true });
    return { ...lead, channel, unread: false, summary: readSummary(lead.summary), formAnswers, ...state };
  }

  /** 分析没跑成时，律师手动重新生成。请求保持到模型返回。 */
  @Post('leads/:id/analysis')
  async analysis(@Param('id') id: string, @CurrentMpUser() user: MpPrincipal) {
    const lawyer = await this.mp.requireLawyer(user.openid);
    const lead = await this.prisma.lead.findFirst({ where: { id, lawyerId: lawyer.id } });
    if (!lead) throw new NotFoundException('线索不存在');
    const current = readSummary(lead.summary);
    if (textOf(current.conclusion) && textOf(current.advice)) {
      return { conclusion: textOf(current.conclusion), advice: textOf(current.advice) };
    }
    try {
      const summary = await this.ai.generateLeadAnalysis(lead.id);
      return { conclusion: summary.conclusion || '', advice: summary.advice || '' };
    } catch (e) {
      const message = e instanceof Error ? e.message : '分析生成失败';
      this.logger.warn(`线索 ${id} 分析失败：${message}`);
      throw new BadRequestException(message);
    }
  }

  @Patch('leads/:id/status')
  async setStatus(@Param('id') id: string, @Body() dto: LeadStatusDto, @CurrentMpUser() user: MpPrincipal) {
    const lawyer = await this.mp.requireLawyer(user.openid);
    const lead = await this.prisma.lead.findFirst({ where: { id, lawyerId: lawyer.id }, select: { id: true } });
    if (!lead) throw new NotFoundException('线索不存在');
    return this.prisma.lead.update({
      where: { id },
      data: { status: dto.status, processedAt: dto.status === 'processed' ? new Date() : null },
    });
  }

  /** 生成带律师 id 的小程序码，客户扫码后进入该律师主页 */
  @Get('wxacode')
  async wxacode(@CurrentMpUser() user: MpPrincipal) {
    const lawyer = await this.mp.requireLawyer(user.openid);
    const token = await this.accessToken();
    const res = await fetch(`https://api.weixin.qq.com/wxa/getwxacodeunlimit?access_token=${token}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        scene: lawyer.id,
        page: 'pages/client/home/index',
        check_path: false,
        env_version: this.config.get<string>('WX_ENV_VERSION') || 'release',
      }),
    });
    const buf = Buffer.from(await res.arrayBuffer());
    const asText = buf.subarray(0, 1).toString() === '{';
    if (asText) {
      const err = JSON.parse(buf.toString()) as { errcode?: number; errmsg?: string };
      this.logger.warn(`生成小程序码失败：${err.errcode} ${err.errmsg}`);
      if (err.errcode === 85412) throw new BadRequestException('当前小程序主体未认证，暂不能生成小程序码。可以先使用「分享小程序给客户」');
      throw new BadRequestException(`小程序码生成失败（${err.errcode ?? ''} ${err.errmsg ?? ''}）`);
    }
    return { image: `data:image/png;base64,${buf.toString('base64')}` };
  }

  private profileData(dto: LawyerProfileDto, accept: string[]) {
    return {
      name: dto.name.trim(),
      phone: dto.phone,
      firm: dto.firm?.trim() || '',
      city: dto.city?.trim() || '',
      years: dto.years?.trim() || '',
      field: dto.field?.trim() || '',
      intro: dto.intro?.trim() || '',
      accept,
    };
  }

  /** 只保留仍启用的咨询类型。管理员停用旧类型后，资料里残留的编号不再导致整单保存失败。 */
  private async cleanAccept(ids?: string[]) {
    const unique = [...new Set((ids ?? []).filter(Boolean))];
    if (!unique.length) return [];
    const rows = await this.prisma.caseType.findMany({ where: { id: { in: unique }, enabled: true }, select: { id: true } });
    const enabled = new Set(rows.map((row) => row.id));
    return unique.filter((id) => enabled.has(id));
  }

  private async profileView(id: string) {
    const lawyer = await this.prisma.lawyer.findUnique({ where: { id } });
    if (!lawyer) throw new NotFoundException('资料不存在');
    const caseTypes = await this.mp.caseTypesOf(lawyer.accept);
    return {
      id: lawyer.id,
      name: lawyer.name,
      phone: lawyer.phone,
      firm: lawyer.firm,
      city: lawyer.city,
      years: lawyer.years,
      field: lawyer.field,
      intro: lawyer.intro,
      photoUrl: visiblePhotoUrl(lawyer.id, lawyer.photoData, lawyer.updatedAt, lawyer.photoUrl),
      accept: lawyer.accept,
      caseTypes,
      verified: lawyer.verified,
      status: lawyer.status,
    };
  }

  private async accessToken() {
    if (this.wxToken.value && this.wxToken.exp > Date.now() + 60_000) return this.wxToken.value;
    const appid = this.config.get<string>('WX_APPID');
    const secret = this.config.get<string>('WX_APPSECRET');
    if (!appid || !secret) throw new BadRequestException('未配置小程序 AppID 或 AppSecret');
    const res = (await fetch(
      `https://api.weixin.qq.com/cgi-bin/token?grant_type=client_credential&appid=${appid}&secret=${secret}`,
    ).then((r) => r.json())) as { access_token?: string; expires_in?: number; errcode?: number; errmsg?: string };
    if (!res.access_token) throw new BadRequestException(`获取微信凭证失败（${res.errcode ?? ''} ${res.errmsg ?? ''}）`);
    this.wxToken = { value: res.access_token, exp: Date.now() + (res.expires_in ?? 7200) * 1000 };
    return res.access_token;
  }
}

function readSummary(value: unknown): Record<string, unknown> {
  if (!value) return {};
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value) as unknown;
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }
  return typeof value === 'object' ? (value as Record<string, unknown>) : {};
}

function textOf(value: unknown) {
  return typeof value === 'string' ? value.trim() : '';
}

function timeOf(value: Date | string | null | undefined) {
  if (!value) return 0;
  const time = new Date(value).getTime();
  return Number.isFinite(time) ? time : 0;
}

const ANALYSIS_FRESH_MS = 3 * 60 * 1000;

function analysisState(lead: {
  analysisStatus: string;
  analysisError: string;
  analysisStartedAt: Date | string | null;
  submittedAt: Date | string;
  summary: unknown;
}) {
  const summary = readSummary(lead.summary);
  if (textOf(summary.conclusion) && textOf(summary.advice)) {
    return { analysisStatus: 'ready', analysisError: '' };
  }
  const started = timeOf(lead.analysisStartedAt) || (lead.analysisStatus === 'pending' ? timeOf(lead.submittedAt) : 0);
  if ((lead.analysisStatus === 'pending' || lead.analysisStatus === 'running') && started > 0 && Date.now() - started < ANALYSIS_FRESH_MS) {
    return { analysisStatus: lead.analysisStatus, analysisError: '' };
  }
  return { analysisStatus: 'failed', analysisError: lead.analysisError || '分析未完成，请重新分析' };
}
