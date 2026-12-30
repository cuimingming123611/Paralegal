import { AdminController } from '../auth/admin-controller.decorator';
import { Get } from '@nestjs/common';
import { maskPhone } from '../../common/crypto';
import { PrismaService } from '../../prisma/prisma.service';

@AdminController('dashboard')
export class DashboardController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async overview() {
    const p = this.prisma;
    const [lawyerTotal, lawyerPending, leadTotal, leadSubmitted, caseTotal, caseEnabled, modelEnabled, recentLawyers, recentLeads] =
      await Promise.all([
        p.lawyer.count(),
        p.lawyer.count({ where: { status: 'pending' } }),
        p.lead.count(),
        p.lead.count({ where: { status: 'submitted' } }),
        p.caseType.count(),
        p.caseType.count({ where: { enabled: true } }),
        p.llmModel.count({ where: { enabled: true } }),
        p.lawyer.findMany({
          orderBy: { createdAt: 'desc' },
          take: 5,
          select: { id: true, name: true, firm: true, status: true, createdAt: true },
        }),
        p.lead.findMany({
          orderBy: { submittedAt: 'desc' },
          take: 5,
          select: { id: true, name: true, phone: true, caseName: true, status: true, unread: true, submittedAt: true },
        }),
      ]);
    return {
      stats: { lawyerTotal, lawyerPending, leadTotal, leadSubmitted, caseTotal, caseEnabled, modelEnabled },
      recentLawyers,
      recentLeads: recentLeads.map((l) => ({ ...l, phone: maskPhone(l.phone) })),
    };
  }
}
