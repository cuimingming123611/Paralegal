import 'dotenv/config';

const BASE = process.env.SMOKE_BASE || 'http://localhost:3000/admin';
let failed = 0;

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

function expect(name: string, cond: boolean, detail?: unknown) {
  if (!cond) failed++;
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${cond ? '' : '  ' + JSON.stringify(detail).slice(0, 300)}`);
}

async function login(username: string, password: string) {
  const r = await call('POST', '/auth/login', { username, password });
  return r.data.token as string;
}

async function main() {
  const pwd = process.env.SEED_ADMIN_PASSWORD!;

  let r = await call('GET', '/dashboard');
  expect('未登录访问被拒绝 401', r.status === 401, r);

  r = await call('POST', '/auth/login', { username: 'admin', password: 'wrong' });
  expect('错误密码 401', r.status === 401, r);

  r = await call('POST', '/auth/login', { username: 'admin', password: pwd });
  expect('超级管理员登录', r.status === 201 && !!r.data.token && r.data.account.passwordHash === undefined, r);
  const T = r.data.token;

  r = await call('GET', '/dashboard', undefined, T);
  expect('仪表盘统计', r.status === 200 && r.data.stats.caseTotal >= 3, r);
  expect('仪表盘电话脱敏', r.data.recentLeads.every((l: any) => l.phone.includes('****')), r.data.recentLeads);

  r = await call('GET', '/models', undefined, T);
  expect('模型列表不含密文、Key 已脱敏', r.status === 200 && r.data[0].apiKeyEnc === undefined && r.data[0].apiKeyMask.includes('******'), r);

  r = await call('GET', '/agents', undefined, T);
  expect('智能体列表 4/4 且四个场景已绑定模型', r.status === 200 && r.data[0].promptCount === 4 && !!r.data[0].models.followup && !!r.data[0].models.advice, r);

  r = await call('GET', '/lawyers?status=pending', undefined, T);
  expect('律师按状态筛选', r.status === 200 && r.data.items.every((l: any) => l.status === 'pending') && r.data.counts.all === 3, r);

  r = await call('GET', '/leads?keyword=' + encodeURIComponent('王'), undefined, T);
  expect('线索关键词搜索 + 列表脱敏', r.status === 200 && r.data.total === 1 && r.data.items[0].phone.includes('****'), r);

  r = await call('POST', '/case-types', { name: '合同纠纷', fields: [{ label: '合同类型', type: 'single', source: 'form', required: true, options: ['买卖'] }], followups: [] }, T);
  expect('单选字段少于 2 个选项被拒绝', r.status === 400, r);

  r = await call('POST', '/case-types', {
    name: '合同纠纷',
    desc: '违约 · 欠款',
    fields: [
      { label: '合同类型', type: 'single', source: 'form', required: true, options: ['买卖', '租赁'] },
      { label: '标的金额', type: 'money', source: 'form', required: false, options: ['应被清空'] },
    ],
    followups: ['合同是否书面签订？'],
  }, T);
  expect('新增案型', r.status === 201 && r.data.fields.length === 2 && r.data.fields[1].options.length === 0, r);
  const ctId = r.data.id;

  r = await call('GET', '/agents/' + ctId, undefined, T);
  expect('新案型自动创建空智能体', r.status === 200 && r.data.models.followup === null && r.data.models.advice === null && r.data.prompts.followup === '', r);

  r = await call('POST', '/leads', { name: '赵先生', phone: '13912345678', caseTypeId: ctId, description: '对方拖欠货款' }, T);
  expect('手动录入线索并生成编号', r.status === 201 && /^L\d{12}$/.test(r.data.leadNo), r);
  const leadId = r.data.id;

  r = await call('GET', '/leads/' + leadId, undefined, T);
  expect('超级管理员看线索详情为完整电话', r.status === 200 && r.data.phone === '13912345678', r);

  r = await call('PATCH', `/leads/${leadId}/status`, { status: 'processed' }, T);
  expect('线索标记已处理', r.status === 200 && r.data.status === 'processed' && !!r.data.processedAt, r);

  r = await call('PUT', '/models/not-exist', { vendor: 'x', modelName: 'y', baseUrl: 'https://a.com' }, T);
  expect('修改不存在的模型 404', r.status === 404, r);

  r = await call('POST', '/accounts', { username: 'smoke_fin', nickname: '测试财务', role: 'finance', password: '123' }, T);
  expect('密码少于 6 位被拒绝', r.status === 400, r);

  const finUser = 'smoke_fin_' + Date.now().toString(36);
  r = await call('POST', '/accounts', { username: finUser, nickname: '测试财务', role: 'finance', password: 'fin123456' }, T);
  expect('新增财务账号', r.status === 201 && r.data.passwordHash === undefined, r);
  const finId = r.data.id;

  const F = await login(finUser, 'fin123456');
  r = await call('GET', '/leads/' + leadId, undefined, F);
  expect('财务查看线索详情电话脱敏', r.status === 200 && r.data.phone === '139****5678', r);
  r = await call('GET', '/models', undefined, F);
  expect('财务不能看模型 403', r.status === 403, r);
  r = await call('POST', '/case-types', { name: 'x', fields: [], followups: [] }, F);
  expect('财务不能改案型 403', r.status === 403, r);

  r = await call('PATCH', `/accounts/${finId}/status`, { status: 'disabled' }, T);
  r = await call('GET', '/dashboard', undefined, F);
  expect('账号停用后旧 token 立即失效', r.status === 401, r);

  r = await call('DELETE', '/case-types/' + ctId, undefined, T);
  expect('删除案型', r.status === 200, r);
  r = await call('GET', '/leads/' + leadId, undefined, T);
  expect('删除案型后线索保留案型名称', r.data.caseTypeId === null && r.data.caseName === '合同纠纷', r);

  console.log(failed ? `\n${failed} 项失败` : '\n全部通过');
  process.exit(failed ? 1 : 0);
}

main();
