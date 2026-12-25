import { AdminController } from '../auth/admin-controller.decorator';
import { BadRequestException, Body, Delete, Get, NotFoundException, Param, Patch, Post, Put } from '@nestjs/common';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { randomBytes } from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { Roles } from '../auth/auth.decorators';
import {
  ATTACHMENT_FORMATS,
  MAX_ATTACHMENT_COUNT,
  describeFormats,
  normalizeAttachmentFormats,
} from '../../common/attachment.config';

export const FIELD_TYPES = ['text', 'area', 'date', 'money', 'single', 'multi', 'attachment'] as const;
export const FIELD_SOURCES = ['form', 'dialog'] as const;

export interface CaseField {
  id: string;
  label: string;
  type: (typeof FIELD_TYPES)[number];
  source: (typeof FIELD_SOURCES)[number];
  required: boolean;
  placeholder: string;
  options: string[];
  /// 附件字段允许数量，最少 1
  maxCount?: number;
  /// 附件字段允许格式：image / pdf / word / excel
  formats?: string[];
}

class FieldDto {
  @IsOptional()
  @IsString()
  id?: string;

  @IsString()
  @MinLength(1, { message: '字段名称不能为空' })
  @MaxLength(50)
  label: string;

  @IsIn(FIELD_TYPES)
  type: CaseField['type'];

  @IsIn(FIELD_SOURCES)
  source: CaseField['source'];

  @IsBoolean()
  required: boolean;

  @IsOptional()
  @IsString()
  placeholder?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  options?: string[];

  @IsOptional()
  @IsInt({ message: '附件数量需为整数' })
  @Min(1, { message: '附件数量最少 1 个' })
  @Max(MAX_ATTACHMENT_COUNT, { message: `附件数量最多 ${MAX_ATTACHMENT_COUNT} 个` })
  maxCount?: number;

  @IsOptional()
  @IsArray()
  @IsIn(ATTACHMENT_FORMATS as unknown as string[], { each: true, message: '附件格式参数不正确' })
  formats?: string[];
}

class CaseTypeDto {
  @IsString()
  @MinLength(1, { message: '案型名称不能为空' })
  @MaxLength(30)
  name: string;

  @IsOptional()
  @IsString()
  icon?: string;

  @IsOptional()
  @Matches(/^#[0-9a-fA-F]{6}$/, { message: '标识色需为 #RRGGBB' })
  color?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  desc?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  guide?: string;

  @IsOptional()
  @IsBoolean()
  enabled?: boolean;

  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => FieldDto)
  fields: FieldDto[];

  @IsArray()
  @ArrayMaxSize(30)
  @IsString({ each: true })
  followups: string[];
}

class CreateCaseTypeDto extends CaseTypeDto {
  @IsOptional()
  @Matches(/^[a-z][a-z0-9_]{1,31}$/, { message: '案型标识为小写字母开头的字母、数字或下划线' })
  id?: string;
}

class EnabledDto {
  @IsBoolean()
  enabled: boolean;
}

function normalizeFields(fields: FieldDto[]): CaseField[] {
  const seen = new Set<string>();
  return fields.map((f, i) => {
    const options = (f.options ?? []).map((o) => o.trim()).filter(Boolean);
    const isChoice = f.type === 'single' || f.type === 'multi';
    const isAttachment = f.type === 'attachment';
    if (isChoice && options.length < 2) {
      throw new BadRequestException(`第 ${i + 1} 个字段「${f.label}」是选择题，至少需要 2 个选项`);
    }
    if (isAttachment && f.source === 'dialog') {
      throw new BadRequestException(`第 ${i + 1} 个字段「${f.label}」为附件字段，填写方式只能选「表单填写」`);
    }
    let id = f.id?.trim() || '';
    if (!id || seen.has(id)) id = 'f' + randomBytes(4).toString('hex');
    seen.add(id);
    const base: CaseField = {
      id,
      label: f.label.trim(),
      type: f.type,
      source: f.source,
      required: f.required,
      placeholder: f.placeholder?.trim() ?? '',
      options: isChoice ? options : [],
    };
    if (isAttachment) {
      const maxCount = Number.isFinite(Number(f.maxCount)) ? Math.max(1, Math.floor(Number(f.maxCount))) : 1;
      const formats = normalizeAttachmentFormats(f.formats);
      base.maxCount = Math.min(maxCount, MAX_ATTACHMENT_COUNT);
      base.formats = formats;
      base.placeholder = describeFormats(formats);
    }
    return base;
  });
}

function toData(dto: CaseTypeDto) {
  return {
    name: dto.name.trim(),
    icon: dto.icon ?? '',
    color: dto.color ?? '#1d3a6e',
    desc: dto.desc ?? '',
    guide: dto.guide ?? '',
    enabled: dto.enabled ?? true,
    fields: normalizeFields(dto.fields) as any,
    followups: dto.followups.map((q) => q.trim()).filter(Boolean),
  };
}

@AdminController('case-types')
export class CaseTypesController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async list() {
    const rows = await this.prisma.caseType.findMany({
      orderBy: [{ sort: 'asc' }, { createdAt: 'asc' }],
      include: { _count: { select: { leads: true } } },
    });
    return rows.map(({ _count, ...c }) => {
      const fields = c.fields as unknown as CaseField[];
      return {
        ...c,
        leadCount: _count.leads,
        formFieldCount: fields.filter((f) => f.source === 'form').length,
        dialogFieldCount: fields.filter((f) => f.source === 'dialog').length,
        followupCount: (c.followups as unknown as string[]).length,
      };
    });
  }

  @Get(':id')
  async detail(@Param('id') id: string) {
    const row = await this.prisma.caseType.findUnique({ where: { id } });
    if (!row) throw new NotFoundException('案件类型不存在');
    return row;
  }

  @Roles('superadmin', 'operator')
  @Post()
  async create(@Body() dto: CreateCaseTypeDto) {
    const id = dto.id || 'ct_' + randomBytes(4).toString('hex');
    if (await this.prisma.caseType.findUnique({ where: { id } })) throw new BadRequestException('案型标识已存在');
    const max = await this.prisma.caseType.aggregate({ _max: { sort: true } });
    return this.prisma.caseType.create({
      data: {
        id,
        ...toData(dto),
        sort: (max._max.sort ?? -1) + 1,
        agent: { create: { prompts: { followup: '', summary: '', analysis: '', advice: '' } } },
      },
    });
  }

  @Roles('superadmin', 'operator')
  @Put(':id')
  async update(@Param('id') id: string, @Body() dto: CaseTypeDto) {
    const row = await this.prisma.caseType.update({ where: { id }, data: toData(dto) });
    await this.prisma.lead.updateMany({ where: { caseTypeId: id }, data: { caseName: row.name } });
    return row;
  }

  @Roles('superadmin', 'operator')
  @Patch(':id/enabled')
  setEnabled(@Param('id') id: string, @Body() dto: EnabledDto) {
    return this.prisma.caseType.update({ where: { id }, data: { enabled: dto.enabled } });
  }

  /**
   * 智能体随案型级联删除；历史线索保留案型名称快照。
   * 免费版数据库没有会话，删除和律师可接案型清理放在同一条 SQL 里完成。
   */
  @Roles('superadmin', 'operator')
  @Delete(':id')
  async remove(@Param('id') id: string) {
    const row = await this.prisma.caseType.findUnique({ where: { id }, select: { id: true } });
    if (!row) throw new NotFoundException('案型不存在');
    await this.prisma.$executeRaw`
      WITH gone AS (
        DELETE FROM "case_type" WHERE "id" = ${id} RETURNING "id"
      )
      UPDATE "lawyer" SET "accept" = array_remove("accept", ${id})
      WHERE ${id} = ANY("accept")
    `;
    return { ok: true };
  }
}
