import { Controller, Get, NotFoundException } from '@nestjs/common';
import { MpService } from './mp.service';
import { PrismaService } from '../prisma/prisma.service';

@Controller('mp/dev')
export class MpDevController {
  constructor(
    private readonly mp: MpService,
    private readonly prisma: PrismaService,
  ) {}

  /** 本地没有名片入口时，列出可进入的律师主页 */
  @Get('entries')
  async entries() {
    if (!this.mp.devEnabled()) throw new NotFoundException();
    return this.prisma.lawyer.findMany({
      where: { status: { not: 'disabled' } },
      orderBy: { createdAt: 'asc' },
      select: { id: true, name: true, firm: true, verified: true },
    });
  }
}
