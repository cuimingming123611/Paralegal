import { Delete, Get, NotFoundException, Param, Query } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { pageArgs, PageQuery } from '../../common/pagination';
import { AdminController } from '../auth/admin-controller.decorator';
import { Roles } from '../auth/auth.decorators';

@AdminController('clients')
export class ClientsController {
  constructor(private readonly prisma: PrismaService) {}

  /** 小程序用户提交咨询后写入。删除客户不会删除线索，线索上的客户关联会被清空。 */
  @Roles('superadmin', 'operator')
  @Get()
  async list(@Query() q: PageQuery) {
    const kw = q.keyword?.trim();
    const where: Prisma.ClientUserWhereInput = kw
      ? { OR: [{ name: { contains: kw } }, { phone: { contains: kw } }] }
      : {};
    const [rows, total] = await Promise.all([
      this.prisma.clientUser.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        include: { _count: { select: { leads: true } } },
        ...pageArgs(q),
      }),
      this.prisma.clientUser.count({ where }),
    ]);
    return {
      items: rows.map(({ _count, openid, ...rest }) => ({
        ...rest,
        leadCount: _count.leads,
      })),
      total,
    };
  }

  @Roles('superadmin', 'operator')
  @Delete(':id')
  async remove(@Param('id') id: string) {
    const row = await this.prisma.clientUser.findUnique({ where: { id }, select: { id: true } });
    if (!row) throw new NotFoundException('客户不存在');
    await this.prisma.clientUser.delete({ where: { id } });
    return { ok: true };
  }
}
