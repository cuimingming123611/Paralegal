import 'dotenv/config';

/** 不调用大模型。会注册一名测试律师并提交一条线索。 */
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

async function login(code: string) {
  const r = await call('POST', '/mp/auth/login', { code });
  return r.data.token as string;
}

async function main() {
  const lawyerToken = await login('dev:mp_lawyer_smoke');
  const clientToken = await login('dev:mp_client_smoke');
  const otherToken = await login('dev:mp_other_smoke');

  let r = await call('GET', '/admin/dashboard', undefined, clientToken);
  expect('客户凭证不能进后台', r.status === 401, r);

  const types = (await call('GET', '/mp/catalog/case-types')).data as any[];
  expect('可接案型列表', Array.isArray(types) && types.length > 0, types);
  const caseTypeId = types[0].id;

  const profile = { name: '测律师', phone: '13800001111', firm: '测试律所', intro: '专注劳动争议', accept: [caseTypeId] };
  r = await call('POST', '/mp/lawyer/register', profile, lawyerToken);
  const registeredNow = r.status === 201;
  const already = r.status === 400 && String(r.data.message).includes('已经注册');
  expect('律师注册或已注册', registeredNow || already, r);
  if (registeredNow) {
    r = await call('POST', '/mp/lawyer/register', profile, lawyerToken);
    expect('重复注册被拒绝', r.status === 400, r);
  } else {
    await call('PUT', '/mp/lawyer/profile', profile, lawyerToken);
  }
  r = await call('PUT', '/mp/lawyer/profile', { ...profile, accept: ['not-a-type', caseTypeId] }, lawyerToken);
  expect('不存在的案型被忽略，已启用的仍保存', r.status === 200 && r.data.accept.length === 1 && r.data.accept[0] === caseTypeId, r.data.accept);

  const me = await call('GET', '/mp/lawyer/me', undefined, lawyerToken);
  const lawyerId = me.data.lawyer.id as string;
  expect('律师资料可读且未默认核验', me.status === 200 && me.data.lawyer.verified === false, me.data.lawyer?.verified);

  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  r = await call('POST', '/mp/lawyer/photo', { dataUrl: png }, lawyerToken);
  expect('上传头像', r.status === 201 && String(r.data.photoUrl).startsWith('/uploads/'), r);
  const file = await fetch(BASE + r.data.photoUrl);
  expect('头像可访问', file.status === 200 && (file.headers.get('content-type') || '').includes('image'), file.status);

  const page = await call('GET', '/mp/catalog/lawyers/' + lawyerId);
  expect('客户能打开律师主页且只能看到其接的案型', page.status === 200 && page.data.caseTypes.length === 1 && page.data.caseTypes[0].id === caseTypeId, page.data.caseTypes);

  r = await call('POST', '/mp/client/leads', {
    lawyerId,
    caseTypeId: types[1]?.id || 'nope',
    name: '王先生',
    phone: '13900002222',
    description: '不该成功',
  }, clientToken);
  expect('不能提交律师不接的案型', r.status === 404, r);

  r = await call('POST', '/mp/client/leads', {
    lawyerId,
    caseTypeId,
    name: '王先生',
    phone: '13900002222',
    description: '公司口头辞退，工资未发。',
    formAnswers: [{ label: '月薪', value: '12000' }],
    followupQA: [{ question: '有合同吗？', answer: '有' }],
    summary: { one_line: '口头辞退且工资未发', timeline: ['本月被口头辞退'], dispute: '解除是否合法', demand: '要工资和赔偿', evidence: ['劳动合同'], missing: '解除通知', conclusion: '客户不该写入结论', advice: '客户不该写入建议' },
  }, clientToken);
  expect('客户提交线索', r.status === 201 && /^L\d{12}$/.test(r.data.leadNo), r);
  const leadId = r.data.id as string;

  const detail = await call('GET', '/mp/client/leads/' + leadId, undefined, clientToken);
  expect('客户看不到分析结论和建议', detail.status === 200 && !detail.data.summary.conclusion && !detail.data.summary.advice && detail.data.summary.one_line, detail.data.summary);

  r = await call('GET', '/mp/client/leads/' + leadId, undefined, otherToken);
  expect('别人看不到这条咨询', r.status === 404, r);

  const lawyerLead = await call('GET', '/mp/lawyer/leads/' + leadId, undefined, lawyerToken);
  expect('律师详情是完整电话', lawyerLead.status === 200 && lawyerLead.data.phone === '13900002222', lawyerLead.data.phone);

  r = await call('GET', '/mp/lawyer/leads/' + leadId, undefined, otherToken);
  expect('其他律师看不到这条线索', r.status === 404 || r.status === 403, r);

  r = await call('PATCH', '/mp/lawyer/leads/' + leadId + '/status', { status: 'processed' }, lawyerToken);
  expect('律师标记已处理', r.status === 200 && r.data.status === 'processed', r);

  const home = await call('GET', '/mp/lawyer/home', undefined, lawyerToken);
  expect('工作台能统计到线索', home.status === 200 && home.data.total >= 1, home.data);

  const code = await call('GET', '/mp/lawyer/wxacode', undefined, lawyerToken);
  const codeOk = code.status === 200 && String(code.data.image).startsWith('data:image/png');
  const unverified = code.status === 400 && String(code.data.message).includes('未认证');
  expect('小程序码可生成，或在主体未认证时给出明确提示', codeOk || unverified, code.data);

  console.log(failed ? `\n${failed} 项失败` : '\n全部通过');
  process.exit(failed ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
