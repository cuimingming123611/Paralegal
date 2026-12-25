import { HttpException, Logger } from '@nestjs/common';
import type { SseChannel } from '../common/sse';
import { LlmError } from './llm-client';

const logger = new Logger('AiSse');

/** 把生成器的片段作为 delta 事件推送，结束时推送 done(结果)；出错推送 error */
export async function pipeToSse<R>(sse: SseChannel, gen: AsyncGenerator<string, R>, toDone: (result: R) => unknown) {
  try {
    let step = await gen.next();
    while (!step.done) {
      sse.send('delta', { text: step.value });
      step = await gen.next();
    }
    sse.send('done', toDone(step.value));
  } catch (e) {
    if (sse.signal.aborted) return;
    const known = e instanceof LlmError || e instanceof HttpException;
    if (!known) logger.error(e);
    sse.send('error', { message: known ? (e as Error).message : 'AI 服务暂时不可用，请稍后重试' });
  } finally {
    sse.end();
  }
}
