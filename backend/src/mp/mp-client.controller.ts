import { Body, Controller, Get, NotFoundException, Param, Post, UseGuards } from '@nestjs/common';
import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsObject, IsOptional, IsString, Matches, MaxLength, MinLength, ValidateNested } from 'class-validator';
import { AiService, parseSummary } from '../ai/ai.service';
import { createLeadWithNo } from '../common/lead-no';
import { PrismaService } from '../prisma/prisma.service';
import { AttachmentsService } from '../storage/attachments.service';
import { CurrentMpUser, MpAuthGuard, MpPrincipal } from './mp-auth.guard';
import { MpService } from './mp.service';
import { RateLimiter } from './rate-limit';

class FileRefDto {
  @IsString() @MaxLength(64) id: string;
}

class AnswerDto {
  @IsOptional() @IsString() @MaxLength(64) fieldId?: string;
  @IsString() @MaxLength(50) label: string;
  @IsString() @MaxLength(2000) value: string;
  @IsOptional() @IsArray() @ArrayMaxSize(20) @ValidateNested({ each: true }) @Type(() => FileRefDto) files?: FileRefDto[];
}

class QaDto {
  @IsString() @MaxLength(2000) question: string;
  @IsString() @MaxLength(2000) answer: string;
}

class SubmitLeadDto {
  @IsString() lawyerId: string;
  @IsString() caseTypeId: string;
  @IsString() @MinLength(1) @MaxLength(20) name: string;
  @Matches(/^1\d{10}$/, { message: '请输入 11 位手机号' }) phone: string;
  @IsOptional() @IsString() @MaxLength(40) channel?: string;
  @IsOptional() @IsString() @MaxLength(5000) description?: string;
  @IsOptional() @IsArray() @ArrayMaxSize(50) @ValidateNested({ each: true }) @Type(() => AnswerDto)
  formAnswers?: AnswerDto[];
  @IsOptional() @IsArray() @ArrayMaxSize(10) @ValidateNested({ each: true }) @Type(() => QaDto)
  followupQA?: QaDto[];
  @IsOptional() @IsObject() summary?: Record<string, unknown>;
}

const submitLimiter = new RateLimiter(10, 10 * 60_000);

@UseGuards(MpAuthGuard)
@Controller('mp/client')
export class MpClientController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mp: MpService,
    private readonly ai: AiService,
    private readonly attachments: AttachmentsService,
  ) {}

  @Get('leads')
  async list(@CurrentMpUser() user: MpPrincipal) {
    const client = await this.prisma.clientUser.findUnique({ where: { openid: user.openid }, select: { id: true } });
    if (!client) return [];
    const rows = await this.prisma.lead.findMany({
      where: { clientId: client.id },
      orderBy: { submittedAt: 'desc' },
      take: 50,
      include: { lawyer: { select: { id: true, name: true, firm: true } } },
    });
    return Promise.all(rows.map(async (l) => this.mp.clientLeadView(l, await this.attachments.decorateAnswers(l.formAnswers, { allowFiles: true }))));
  }

  @Get('leads/:id')
  async detail(@Param('id') id: string, @CurrentMpUser() user: MpPrincipal) {
    const lead = await this.prisma.lead.findFirst({
      where: { id, client: { openid: user.openid } },
      include: { lawyer: { select: { id: true, name: true, firm: true } } },
    });
    if (!lead) throw new NotFoundException('咨询记录不存在');
    return this.mp.clientLeadView(lead, await this.attachments.decorateAnswers(lead.formAnswers, { allowFiles: true }));
  }

  @Post('leads')
  async submit(@Body() dto: SubmitLeadDto, @CurrentMpUser() user: MpPrincipal) {
    submitLimiter.check(user.openid);
    const lawyer = await this.mp.publicLawyer(dto.lawyerId);
    const caseType = lawyer.caseTypes.find((c) => c.id === dto.caseTypeId);
    if (!caseType) throw new NotFoundException('暂不接受这类咨询');

    const client = await this.prisma.clientUser.upsert({
      where: { openid: user.openid },
      create: { openid: user.openid, name: dto.name.trim(), phone: dto.phone },
      update: { name: dto.name.trim(), phone: dto.phone },
    });

    let summary: ReturnType<typeof parseSummary> | null = null;
    if (dto.summary) {
      try {
        const parsed = parseSummary(JSON.stringify(dto.summary));
        summary = parsed.one_line ? parsed : null;
      } catch {
        summary = null;
      }
    }

    const prepared = await this.attachments.prepareAnswers(user.openid, caseType, dto.formAnswers ?? []);

    const description = dto.description?.trim() || '';
    // 带附件时不做去重短路，否则新上传的附件不会出现在任何线索上
    const duplicate = prepared.attachmentIds.length
      ? null
      : await this.recentDuplicate(client.id, lawyer.id, caseType.id, dto.phone, description);
    if (duplicate) return { id: duplicate.id, leadNo: duplicate.leadNo };

    const lead = await createLeadWithNo(this.prisma, {
      lawyerId: lawyer.id,
      clientId: client.id,
      caseTypeId: caseType.id,
      caseName: caseType.name,
      name: dto.name.trim(),
      phone: dto.phone,
      channel: dto.channel?.trim() || '个人主页',
      source: 'miniprogram',
      description,
      formAnswers: prepared.answers as unknown as object[],
      followupQA: (dto.followupQA ?? []) as object[],
      summary: (summary ?? undefined) as object | undefined,
      analysisStatus: 'pending',
    });
    await this.attachments.bindToLead(prepared.attachmentIds, lead.id);
    await this.prisma.lawyer.update({ where: { id: lawyer.id }, data: { consultCount: { increment: 1 } } });
    this.ai.scheduleLeadAnalysis(lead.id);
    await this.ai.waitUntilStarted(lead.id);
    return { id: lead.id, leadNo: lead.leadNo };
  }

  /** 同一咨询短时间内再次点击，返回已有线索，避免超时重试生成多条 */
  private async recentDuplicate(clientId: string, lawyerId: string, caseTypeId: string, phone: string, description: string) {
    const row = await this.prisma.lead.findFirst({
      where: { clientId, lawyerId, caseTypeId, phone },
      orderBy: { submittedAt: 'desc' },
      select: { id: true, leadNo: true, description: true, submittedAt: true },
    });
    if (!row || row.description !== description) return null;
    const at = new Date(row.submittedAt).getTime();
    if (!Number.isFinite(at) || Date.now() - at > 10 * 60 * 1000) return null;
    return row;
  }
}
