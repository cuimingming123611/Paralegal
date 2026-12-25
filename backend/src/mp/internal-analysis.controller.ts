import { Controller, Headers, Param, Post, UnauthorizedException } from '@nestjs/common';
import { AiService } from '../ai/ai.service';

/** 提交接口拉起的分析请求。不走用户登录，只接受本机带着内部密钥的调用。 */
@Controller('internal/leads')
export class InternalAnalysisController {
  constructor(private readonly ai: AiService) {}

  @Post(':id/analysis')
  async run(@Param('id') id: string, @Headers('x-internal-key') key?: string) {
    if (!this.ai.acceptsInternalKey(key)) throw new UnauthorizedException();
    await this.ai.generateLeadAnalysis(id);
    return { ok: true };
  }
}
