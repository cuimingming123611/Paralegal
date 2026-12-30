import { AdminController } from '../auth/admin-controller.decorator';
import { BadRequestException, Body, Get, NotFoundException, Param, Patch, Post, Query } from '@nestjs/common';
import { Lead, LeadStatus, Prisma } from '@prisma/client';
import { IsEnum, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { AiService } from '../../ai/ai.service';
import { maskPhone } from '../../common/crypto';
import { createLeadWithNo } from '../../common/lead-no';
import { pageArgs, PageQuery } from '../../common/pagination';
import { PrismaService } from '../../prisma/prisma.service';
import { AttachmentsService } from '../../storage/attachments.service';
import { AdminPrincipal, CurrentAdmin, Roles } from '../auth/auth.decorators';

class LeadQuery extends PageQuery {
  @IsOptional() @IsEnum(LeadStatus)
  status?: LeadStatus;
}

class CreateLeadDto {
  @IsString() @MinLength(1, { message: '客户称呼不能为空' }) @MaxLength(20)
  name: string;

  @Matches(/^1\d{10}$/, { message: '请输入 11 位手机号' })
  phone: string;

  @IsString()
  caseTypeId: string;

  @IsOptional() @IsString() @MaxLength(20)
  channel?: string;

  @IsOptional() @IsString()
  lawyerId?: string;

  @IsOptional() @IsString() @MaxLength(5000)
  description?: string;
}

class StatusDto {
  @IsEnum(LeadStatus)
  status: LeadStatus;
}

type LeadWithLawyer = Lead & { lawyer: { id: string; name: string } | null };

function listView(l: LeadWithLawyer) {
  const summary = (l.summary ?? {}) as { one_line?: string };
  return {
    id: l.id,
    leadNo: l.leadNo,
    name: l.name,
    phone: maskPhone(l.phone),
    caseTypeId: l.caseTypeId,
    caseName: l.caseName,
    channel: l.channel,
    source: l.source,
    status: l.status,
    unread: l.unread,
    oneLine: summary.one_line || l.description.slice(0, 60),
    lawyer: l.lawyer,
    submittedAt: l.submittedAt,
  };
}

@AdminController('leads')
export class LeadsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ai: AiService,
    private readonly attachments: AttachmentsService,
  ) {}

  @Get()
  async list(@Query() q: LeadQuery) {
    const kw = q.keyword?.trim();
    const where: Prisma.LeadWhereInput = {
      ...(q.status ? { status: q.status } : {}),
      ...(kw
        ? {
            OR: [
              { name: { contains: kw } },
              { phone: { contains: kw } },
              { channel: { contains: kw } },
              { leadNo: { contains: kw } },
            ],
          }
        : {}),
    };
    const [items, total, grouped] = await Promise.all([
      this.prisma.lead.findMany({
        where,
        orderBy: { submittedAt: 'desc' },
        include: { lawyer: { select: { id: true, name: true } } },
        ...pageArgs(q),
      }),
      this.prisma.lead.count({ where }),
      this.prisma.lead.groupBy({ by: ['status'], _count: true }),
    ]);
    const counts = { all: 0, submitted: 0, processed: 0 };
    for (const g of grouped) {
      counts[g.status] = g._count;
      counts.all += g._count;
    }
    return { items: items.map(listView), total, counts };
  }

  @Get(':id')
  async detail(@Param('id') id: string, @CurrentAdmin() admin: AdminPrincipal) {
    const lead = await this.prisma.lead.findUnique({
      where: { id },
      include: { lawyer: { select: { id: true, name: true, firm: true, phone: true } } },
    });
    if (!lead) throw new NotFoundException('线索不存在');
    if (lead.unread && admin.role !== 'finance') {
      await this.prisma.lead.update({ where: { id }, data: { unread: false } });
      lead.unread = false;
    }
    const formAnswers = await this.attachments.decorateAnswers(lead.formAnswers, {
      allowFiles: admin.role !== 'finance',
      scope: 'admin',
    });
    return { ...lead, formAnswers, phone: admin.role === 'finance' ? maskPhone(lead.phone) : lead.phone };
  }

  @Roles('superadmin', 'operator')
  @Post()
  async create(@Body() dto: CreateLeadDto) {
    const caseType = await this.prisma.caseType.findUnique({ where: { id: dto.caseTypeId } });
    if (!caseType) throw new BadRequestException('案件类型不存在');
    if (dto.lawyerId && !(await this.prisma.lawyer.findUnique({ where: { id: dto.lawyerId } }))) {
      throw new BadRequestException('律师不存在');
    }
    return createLeadWithNo(this.prisma, {
      name: dto.name.trim(),
      phone: dto.phone,
      caseTypeId: caseType.id,
      caseName: caseType.name,
      channel: dto.channel || '线下',
      lawyerId: dto.lawyerId || null,
      description: dto.description ?? '',
      source: 'manual',
      unread: false,
    });
  }

  /** 同步等待生成完成（通常 20-60 秒），前端需放宽该请求的超时 */
  @Roles('superadmin', 'operator')
  @Post(':id/regenerate')
  async regenerate(@Param('id') id: string) {
    const summary = await this.ai.generateLeadAnalysis(id);
    return { summary };
  }

  @Roles('superadmin', 'operator')
  @Patch(':id/status')
  setStatus(@Param('id') id: string, @Body() dto: StatusDto) {
    return this.prisma.lead.update({
      where: { id },
      data: { status: dto.status, processedAt: dto.status === 'processed' ? new Date() : null, unread: false },
    });
  }
}
