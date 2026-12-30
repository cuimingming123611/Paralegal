import { AdminController } from '../auth/admin-controller.decorator';
import { Body, Get, NotFoundException, Param, Patch, Post, Put, Query } from '@nestjs/common';
import { LawyerStatus, Prisma } from '@prisma/client';
import { IsArray, IsBoolean, IsEnum, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { PrismaService } from '../../prisma/prisma.service';
import { Roles } from '../auth/auth.decorators';
import { pageArgs, PageQuery } from '../../common/pagination';

class LawyerDto {
  @IsString() @MinLength(1, { message: '姓名不能为空' }) @MaxLength(20)
  name: string;

  @Matches(/^1\d{10}$/, { message: '请输入 11 位手机号' })
  phone: string;

  @IsOptional() @IsString() @MaxLength(60) firm?: string;
  @IsOptional() @IsString() @MaxLength(20) city?: string;
  @IsOptional() @IsString() @MaxLength(20) years?: string;
  @IsOptional() @IsString() @MaxLength(60) field?: string;
  @IsOptional() @IsString() @MaxLength(2000) intro?: string;

  @IsOptional() @IsArray() @IsString({ each: true })
  accept?: string[];

  @IsOptional() @IsBoolean()
  verified?: boolean;
}

class StatusDto {
  @IsEnum(LawyerStatus)
  status: LawyerStatus;
}

class LawyerQuery extends PageQuery {
  @IsOptional() @IsEnum(LawyerStatus)
  status?: LawyerStatus;
}

@AdminController('lawyers')
export class LawyersController {
  constructor(private readonly prisma: PrismaService) {}

  @Roles('superadmin', 'operator')
  @Get()
  async list(@Query() q: LawyerQuery) {
    const kw = q.keyword?.trim();
    const where: Prisma.LawyerWhereInput = {
      ...(q.status ? { status: q.status } : {}),
      ...(kw
        ? { OR: [{ name: { contains: kw } }, { firm: { contains: kw } }, { phone: { contains: kw } }] }
        : {}),
    };
    const [items, total, grouped] = await Promise.all([
      this.prisma.lawyer.findMany({ where, orderBy: { createdAt: 'desc' }, ...pageArgs(q) }),
      this.prisma.lawyer.count({ where }),
      this.prisma.lawyer.groupBy({ by: ['status'], _count: true }),
    ]);
    const counts = { all: 0, pending: 0, approved: 0, disabled: 0 };
    for (const g of grouped) {
      counts[g.status] = g._count;
      counts.all += g._count;
    }
    return { items: items.map(hidePhoto), total, counts };
  }

  @Roles('superadmin', 'operator')
  @Get(':id')
  async detail(@Param('id') id: string) {
    const row = await this.prisma.lawyer.findUnique({ where: { id }, include: { _count: { select: { leads: true } } } });
    if (!row) throw new NotFoundException('律师不存在');
    const { _count, photoData, ...rest } = row;
    return { ...rest, leadCount: _count.leads };
  }

  @Roles('superadmin', 'operator')
  @Post()
  create(@Body() dto: LawyerDto) {
    return this.prisma.lawyer.create({ data: { ...dto, status: 'approved' } }).then(hidePhoto);
  }

  @Roles('superadmin', 'operator')
  @Put(':id')
  update(@Param('id') id: string, @Body() dto: LawyerDto) {
    return this.prisma.lawyer.update({ where: { id }, data: dto }).then(hidePhoto);
  }

  /** 审核通过即视为已核验执业资质 */
  @Roles('superadmin', 'operator')
  @Patch(':id/status')
  setStatus(@Param('id') id: string, @Body() dto: StatusDto) {
    return this.prisma.lawyer
      .update({
        where: { id },
        data: { status: dto.status, ...(dto.status === 'approved' ? { verified: true } : {}) },
      })
      .then(hidePhoto);
  }
}

function hidePhoto<T extends { photoData: string }>(row: T) {
  const { photoData, ...rest } = row;
  return rest;
}
