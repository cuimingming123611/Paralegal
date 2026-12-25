import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { decryptSecret } from '../src/common/crypto';

const prisma = new PrismaClient();

async function main() {
  const models = await prisma.llmModel.findMany({ where: { enabled: true } });
  if (!models.length) throw new Error('没有启用的模型');

  for (const m of models) {
    const url = m.baseUrl.replace(/\/+$/, '') + '/chat/completions';
    const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${decryptSecret(m.apiKeyEnc)}` };
    const messages = [{ role: 'user', content: '用一句话说明你是谁。' }];
    console.log(`\n== ${m.vendor} / ${m.modelName} @ ${url}`);

    let t = Date.now();
    const res = await fetch(url, { method: 'POST', headers, body: JSON.stringify({ model: m.modelName, messages, max_tokens: 100 }) });
    const body: any = await res.json();
    if (!res.ok) {
      console.log(`非流式失败 HTTP ${res.status}:`, JSON.stringify(body));
      continue;
    }
    console.log(`非流式 OK ${Date.now() - t}ms，实际模型 ${body.model}：${body.choices?.[0]?.message?.content}`);

    t = Date.now();
    const sres = await fetch(url, { method: 'POST', headers, body: JSON.stringify({ model: m.modelName, messages, max_tokens: 100, stream: true }) });
    if (!sres.ok || !sres.body) {
      console.log(`流式失败 HTTP ${sres.status}:`, await sres.text());
      continue;
    }
    let chunks = 0;
    let firstMs = 0;
    let text = '';
    const decoder = new TextDecoder();
    let buf = '';
    for await (const part of sres.body as any) {
      buf += decoder.decode(part, { stream: true });
      const lines = buf.split('\n');
      buf = lines.pop() ?? '';
      for (const line of lines) {
        const data = line.replace(/^data:\s*/, '').trim();
        if (!data || data === '[DONE]') continue;
        const delta = JSON.parse(data).choices?.[0]?.delta?.content;
        if (delta) {
          if (!chunks) firstMs = Date.now() - t;
          chunks++;
          text += delta;
        }
      }
    }
    console.log(`流式 OK 首字 ${firstMs}ms，共 ${chunks} 段，总耗时 ${Date.now() - t}ms：${text}`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
