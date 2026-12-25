import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

function datePart(d = new Date()): string {
  const bj = new Date(d.getTime() + 8 * 3600 * 1000);
  return bj.toISOString().slice(0, 10).replace(/-/g, '');
}

/** 线索编号 L + 北京时间日期 + 当日 4 位序号，如 L202612050001；撞号时重试 */
export async function createLeadWithNo(
  prisma: PrismaService,
  data: Omit<Prisma.LeadUncheckedCreateInput, 'leadNo'>,
) {
  const prefix = 'L' + datePart();
  for (let attempt = 0; attempt < 5; attempt++) {
    const last = await prisma.lead.findFirst({
      where: { leadNo: { startsWith: prefix } },
      orderBy: { leadNo: 'desc' },
      select: { leadNo: true },
    });
    const seq = (last ? Number(last.leadNo.slice(prefix.length)) : 0) + 1 + attempt;
    try {
      return await prisma.lead.create({ data: { ...data, leadNo: prefix + String(seq).padStart(4, '0') } });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') continue;
      throw e;
    }
  }
  throw new Error('生成线索编号失败，请重试');
}
