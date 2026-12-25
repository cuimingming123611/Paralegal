import { BadRequestException, Body, Controller, NotFoundException, Post, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { IsString } from 'class-validator';
import { AiInputDto, toContext } from '../ai/ai-input.dto';
import { AiService } from '../ai/ai.service';
import { pipeToSse } from '../ai/pipe-sse';
import { openSse } from '../common/sse';
import { PrismaService } from '../prisma/prisma.service';
import { CurrentMpUser, MpAuthGuard, MpPrincipal } from './mp-auth.guard';
import { RateLimiter } from './rate-limit';

class MpAiDto extends AiInputDto {
  @IsString()
  caseTypeId: string;
}

const aiLimiter = new RateLimiter(30, 10 * 60_000);

/**
 * SSE 事件：
 * - delta { text }：增量文字
 * - done  追问 { question, end, round, maxRounds } / 摘要 { summary }
 * - error { message }
 */
@UseGuards(MpAuthGuard)
@Controller('mp/ai')
export class MpAiController {
  constructor(
    private readonly ai: AiService,
    private readonly prisma: PrismaService,
  ) {}

  private async agentFor(caseTypeId: string) {
    const caseType = await this.prisma.caseType.findUnique({ where: { id: caseTypeId }, select: { enabled: true } });
    if (!caseType) throw new NotFoundException('案件类型不存在');
    if (!caseType.enabled) throw new BadRequestException('该案件类型暂不接受咨询');
    return this.ai.resolveAgent(caseTypeId);
  }

  @Post('followup')
  async followup(@Body() dto: MpAiDto, @CurrentMpUser() user: MpPrincipal, @Res() res: Response) {
    aiLimiter.check(user.openid);
    const agent = await this.agentFor(dto.caseTypeId);
    const ctx = toContext(agent.caseName, dto);
    const maxRounds = this.ai.maxFollowupRounds(agent);
    const cancel = new AbortController();
    const gen = this.ai.followupStream(agent, ctx, cancel.signal);
    const sse = openSse(res);
    sse.signal.addEventListener('abort', () => cancel.abort());
    await pipeToSse(sse, gen, (question) => ({
      question,
      end: question === null,
      round: ctx.followupQA.length + (question === null ? 0 : 1),
      maxRounds,
    }));
  }

  @Post('summary')
  async summary(@Body() dto: MpAiDto, @CurrentMpUser() user: MpPrincipal, @Res() res: Response) {
    aiLimiter.check(user.openid);
    const agent = await this.agentFor(dto.caseTypeId);
    const ctx = toContext(agent.caseName, dto);
    if (!ctx.formAnswers.length && !ctx.description.trim()) throw new BadRequestException('请先填写案情信息');
    const cancel = new AbortController();
    const gen = this.ai.summaryStream(agent, ctx, cancel.signal);
    const sse = openSse(res);
    sse.signal.addEventListener('abort', () => cancel.abort());
    await pipeToSse(sse, gen, (summary) => ({ summary }));
  }
}
