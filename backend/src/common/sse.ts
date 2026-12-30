import type { Response } from 'express';

export interface SseChannel {
  send(event: string, data: unknown): void;
  end(): void;
  /** 客户端断开时触发，用于中止上游模型请求 */
  signal: AbortSignal;
}

export function openSse(res: Response): SseChannel {
  res.status(200);
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();

  const controller = new AbortController();
  let closed = false;
  // 部分网关 60 秒无数据会断开，模型推理阶段可能长时间没有正文输出
  const heartbeat = setInterval(() => !closed && res.write(': ping\n\n'), 15_000);
  const finish = () => {
    if (closed) return;
    closed = true;
    clearInterval(heartbeat);
  };
  res.on('close', () => {
    if (!res.writableEnded) controller.abort();
    finish();
  });

  return {
    signal: controller.signal,
    send(event, data) {
      if (closed) return;
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    },
    end() {
      finish();
      res.end();
    },
  };
}
