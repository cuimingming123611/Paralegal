import { Injectable, Logger } from '@nestjs/common';
import { LlmModel } from '@prisma/client';
import { decryptSecret } from '../common/crypto';
import { PrismaService } from '../prisma/prisma.service';

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface ChatOptions {
  scene: string;
  caseTypeId?: string | null;
  leadId?: string | null;
  json?: boolean;
  temperature?: number;
  signal?: AbortSignal;
}

const TIMEOUT_MS = 120_000;

export class LlmError extends Error {}

/** DeepSeek 默认会先思考。其他厂商不传该字段，避免不兼容的参数导致调用失败。 */
function thinkingBody(model: LlmModel): { thinking?: { type: 'enabled' | 'disabled' } } {
  const vendor = model.vendor.toLowerCase();
  const host = model.baseUrl.toLowerCase();
  if (!vendor.includes('deepseek') && !host.includes('deepseek')) return {};
  return { thinking: { type: model.thinking ? 'enabled' : 'disabled' } };
}

function emptyContentError(model: LlmModel, finishReason?: string) {
  return new LlmError(
    finishReason === 'length'
      ? `模型 ${model.modelName} 输出达到最大 Token（${model.maxTokens}）仍未给出正文，推理模型的思考过程也计入上限，请在模型管理中调大`
      : '模型返回内容为空',
  );
}

@Injectable()
export class LlmClient {
  private readonly logger = new Logger(LlmClient.name);

  constructor(private readonly prisma: PrismaService) {}

  /** 流式调用；逐段产出正文，推理模型的 reasoning_content 不外露 */
  async *stream(model: LlmModel, messages: ChatMessage[], opts: ChatOptions): AsyncGenerator<string, string> {
    const started = Date.now();
    const { res, abort, cleanup } = await this.request(model, messages, opts, true);
    let full = '';
    let finishReason = '';
    let usage = { prompt_tokens: 0, completion_tokens: 0 };
    let error = '';
    try {
      const decoder = new TextDecoder();
      let buf = '';
      for await (const part of res.body as unknown as AsyncIterable<Uint8Array>) {
        buf += decoder.decode(part, { stream: true });
        const lines = buf.split('\n');
        buf = lines.pop() ?? '';
        for (const line of lines) {
          const data = line.replace(/^data:\s*/, '').trim();
          if (!data || data === '[DONE]' || data.startsWith(':')) continue;
          const json = JSON.parse(data);
          if (json.usage) usage = json.usage;
          finishReason = json.choices?.[0]?.finish_reason || finishReason;
          const delta: string | undefined = json.choices?.[0]?.delta?.content;
          if (delta) {
            full += delta;
            yield delta;
          }
        }
      }
      if (!full.trim()) throw emptyContentError(model, finishReason);
      return full;
    } catch (e) {
      error = (e as Error).message;
      throw e instanceof LlmError ? e : new LlmError('模型响应中断：' + error);
    } finally {
      cleanup();
      abort();
      await this.log(model, opts, usage, Date.now() - started, error);
    }
  }

  async complete(model: LlmModel, messages: ChatMessage[], opts: ChatOptions): Promise<string> {
    const started = Date.now();
    const { res, cleanup } = await this.request(model, messages, opts, false);
    let error = '';
    let usage = { prompt_tokens: 0, completion_tokens: 0 };
    try {
      const body: any = await res.json();
      usage = body.usage ?? usage;
      const content: string = body.choices?.[0]?.message?.content ?? '';
      if (!content.trim()) throw emptyContentError(model, body.choices?.[0]?.finish_reason);
      return content;
    } catch (e) {
      error = (e as Error).message;
      throw e instanceof LlmError ? e : new LlmError('解析模型响应失败：' + error);
    } finally {
      cleanup();
      await this.log(model, opts, usage, Date.now() - started, error);
    }
  }

  private async request(model: LlmModel, messages: ChatMessage[], opts: ChatOptions, stream: boolean) {
    if (!model.enabled) throw new LlmError(`模型 ${model.modelName} 已停用`);
    const apiKey = decryptSecret(model.apiKeyEnc);
    if (!apiKey) throw new LlmError(`模型 ${model.modelName} 未配置 API Key`);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(new LlmError('模型响应超时')), TIMEOUT_MS);
    const onAbort = () => controller.abort(new LlmError('请求已取消'));
    opts.signal?.addEventListener('abort', onAbort);
    const cleanup = () => {
      clearTimeout(timer);
      opts.signal?.removeEventListener('abort', onAbort);
    };

    const body = {
      model: model.modelName,
      messages,
      temperature: opts.temperature ?? model.temperature,
      max_tokens: model.maxTokens,
      stream,
      ...(stream ? { stream_options: { include_usage: true } } : {}),
      ...(opts.json ? { response_format: { type: 'json_object' } } : {}),
      ...thinkingBody(model),
    };

    let res: Response;
    try {
      res = await fetch(model.baseUrl.replace(/\/+$/, '') + '/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
    } catch (e) {
      cleanup();
      const reason = controller.signal.reason;
      const err = reason instanceof LlmError ? reason : new LlmError('无法连接模型服务：' + (e as Error).message);
      await this.log(model, opts, { prompt_tokens: 0, completion_tokens: 0 }, 0, err.message);
      throw err;
    }
    if (!res.ok) {
      cleanup();
      const text = await res.text().catch(() => '');
      const err = new LlmError(`模型服务返回 ${res.status}：${text.slice(0, 200)}`);
      await this.log(model, opts, { prompt_tokens: 0, completion_tokens: 0 }, 0, err.message);
      throw err;
    }
    return { res, cleanup, abort: () => controller.abort() };
  }

  private async log(
    model: LlmModel,
    opts: ChatOptions,
    usage: { prompt_tokens?: number; completion_tokens?: number },
    latencyMs: number,
    error: string,
  ) {
    try {
      await this.prisma.aiCallLog.create({
        data: {
          scene: opts.scene,
          caseTypeId: opts.caseTypeId ?? null,
          leadId: opts.leadId ?? null,
          modelId: model.id,
          promptTokens: usage.prompt_tokens ?? 0,
          completionTokens: usage.completion_tokens ?? 0,
          latencyMs,
          success: !error,
          error: error.slice(0, 500),
        },
      });
    } catch (e) {
      this.logger.warn('写入 AI 调用日志失败：' + (e as Error).message);
    }
  }
}
