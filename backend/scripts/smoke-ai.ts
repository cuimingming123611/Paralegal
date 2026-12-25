import 'dotenv/config';

/** 会真实调用大模型（约 5-6 次），需后端已启动且 MP_DEV_LOGIN=true */
const BASE = process.env.SMOKE_BASE || 'http://localhost:3000';
let failed = 0;

function expect(name: string, cond: boolean, detail?: unknown) {
  if (!cond) failed++;
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${cond ? '' : '  ' + JSON.stringify(detail).slice(0, 400)}`);
}

async function call(method: string, path: string, body?: unknown, token?: string) {
  const res = await fetch(BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let data: any = text;
  try {
    data = JSON.parse(text);
  } catch {}
  return { status: res.status, data };
}

interface SseResult {
  status: number;
  deltas: string;
  events: { event: string; data: any }[];
  firstDeltaMs: number;
  totalMs: number;
}

async function sse(path: string, body: unknown, token: string): Promise<SseResult> {
  const start = Date.now();
  const res = await fetch(BASE + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  const out: SseResult = { status: res.status, deltas: '', events: [], firstDeltaMs: -1, totalMs: 0 };
  if (!res.ok || !res.body) {
    out.events.push({ event: 'http', data: await res.text() });
    return out;
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    let idx: number;
    while ((idx = buf.indexOf('\n\n')) >= 0) {
      const block = buf.slice(0, idx);
      buf = buf.slice(idx + 2);
      const event = /^event: (.*)$/m.exec(block)?.[1];
      const data = /^data: (.*)$/m.exec(block)?.[1];
      if (!event || data === undefined) continue;
      const parsed = JSON.parse(data);
      if (event === 'delta') {
        if (out.firstDeltaMs < 0) out.firstDeltaMs = Date.now() - start;
        out.deltas += parsed.text;
      } else out.events.push({ event, data: parsed });
    }
  }
  out.totalMs = Date.now() - start;
  return out;
}

const done = (r: SseResult) => r.events.find((e) => e.event === 'done')?.data;

async function main() {
  let r = await call('POST', '/mp/auth/login', { code: 'dev:smoke_user_1' });
  expect('小程序开发模式登录', r.status === 201 && !!r.data.token, r);
  const mpToken: string = r.data.token;

  r = await call('POST', '/admin/auth/login', { username: 'admin', password: process.env.SEED_ADMIN_PASSWORD });
  const adminToken: string = r.data.token;

  r = await call('GET', '/admin/dashboard', undefined, mpToken);
  expect('小程序凭证不能访问后台 401', r.status === 401, r);
  r = await call('POST', '/mp/ai/followup', { caseTypeId: 'x' }, adminToken);
  expect('后台凭证不能调用小程序接口 401', r.status === 401, r);

  const caseTypes = (await call('GET', '/admin/case-types', undefined, adminToken)).data as any[];
  const ct = caseTypes.find((c) => c.enabled && c.name.includes('劳动')) ?? caseTypes.find((c) => c.enabled);
  console.log(`使用案件类型：${ct.name}（${ct.id}）`);

  r = await call('POST', '/mp/ai/followup', { caseTypeId: 'not_exist' }, mpToken);
  expect('不存在的案件类型 404（SSE 前返回普通错误）', r.status === 404, r);

  const input = {
    caseTypeId: ct.id,
    formAnswers: [
      { label: '入职时间', value: '2022年3月' },
      { label: '月薪', value: '12000元' },
    ],
    description: '公司上个月突然口头通知我不用来上班了，没有书面通知，也没说赔偿，最后一个月工资还没发。',
    followupQA: [] as { question: string; answer: string }[],
  };

  const f1 = await sse('/mp/ai/followup', input, mpToken);
  const d1 = done(f1);
  expect('追问流式返回 done', f1.status === 200 && !!d1, f1);
  expect('追问有增量输出且与最终问题一致', !!d1?.question && f1.deltas === d1.question, { deltas: f1.deltas, d1 });
  console.log(`  首字 ${f1.firstDeltaMs}ms / 总 ${f1.totalMs}ms，第 ${d1?.round}/${d1?.maxRounds} 轮：${d1?.question}`);

  input.followupQA.push(
    { question: d1?.question ?? '是否签订书面劳动合同？', answer: '签了，三年期，还没到期' },
    { question: '公司有没有给出辞退理由？', answer: '说是业务调整，没有书面理由' },
    { question: '是否缴纳社保？', answer: '一直有缴' },
  );

  const s = await sse('/mp/ai/summary', input, mpToken);
  const summary = done(s)?.summary;
  expect('摘要流式返回结构化 JSON', s.status === 200 && typeof summary?.one_line === 'string' && Array.isArray(summary?.timeline), s.events);
  console.log(`  首字 ${s.firstDeltaMs}ms / 总 ${s.totalMs}ms，一句话：${summary?.one_line}`);

  const t = await sse(
    `/admin/agents/${ct.id}/test`,
    { scene: 'advice', prompt: '你是资深劳动法律师，请用不超过 3 条要点给出处理建议。', sample: { ...input, summary } },
    adminToken,
  );
  const tr = done(t)?.result;
  expect('后台提示词试跑（覆盖提示词）', t.status === 200 && typeof tr === 'string' && tr.length > 0, t.events);
  console.log(`  总 ${t.totalMs}ms：${String(tr).slice(0, 80).replace(/\n/g, ' ')}…`);

  const bad = await call('POST', `/admin/agents/${ct.id}/test`, { scene: 'nope', sample: input }, adminToken);
  expect('试跑场景非法 400', bad.status === 400, bad);

  const leads = (await call('GET', '/admin/leads?pageSize=50', undefined, adminToken)).data;
  const leadId = leads.items.find((l: any) => l.caseTypeId).id;
  const g = await call('POST', `/admin/leads/${leadId}/regenerate`, undefined, adminToken);
  expect(
    '线索重新生成 AI 分析',
    g.status === 201 && !!g.data.summary?.one_line && !!g.data.summary?.conclusion && !!g.data.summary?.advice,
    g,
  );

  console.log(failed ? `\n${failed} 项失败` : '\n全部通过');
  process.exit(failed ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
