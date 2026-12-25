import 'dotenv/config';
import { AdminRole, AccountStatus, LawyerStatus, LeadStatus } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { encryptSecret, maskSecret } from '../src/common/crypto';
import { createPrismaClient } from '../src/prisma/client';
import seed from './seed-data.json';

const prisma = createPrismaClient();

function toDate(s: string): Date {
  return new Date(s.replace(' ', 'T') + ':00+08:00');
}

function requireEnv(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`缺少环境变量 ${name}`);
  return v;
}

async function main() {
  const caseIdByName = new Map<string, string>();
  for (const [i, c] of seed.caseTypes.entries()) {
    caseIdByName.set(c.name, c.id);
    const data = {
      name: c.name,
      icon: c.icon,
      color: c.color,
      desc: c.desc,
      guide: c.guide,
      enabled: c.enabled,
      sort: i,
      fields: c.fields,
      followups: c.followups,
    };
    await prisma.caseType.upsert({ where: { id: c.id }, create: { id: c.id, ...data }, update: data });
  }

  const apiKey = requireEnv('SEED_LLM_API_KEY');
  const modelName = requireEnv('SEED_LLM_MODEL');
  const modelData = {
    vendor: process.env.SEED_LLM_VENDOR || 'DeepSeek',
    modelName,
    baseUrl: requireEnv('SEED_LLM_BASE_URL'),
    apiKeyEnc: encryptSecret(apiKey),
    apiKeyMask: maskSecret(apiKey),
    enabled: true,
    temperature: 0.7,
    maxTokens: 8192,
    usage: '追问 / 摘要 / 分析 / 建议',
  };
  const existingModel = await prisma.llmModel.findFirst({ where: { modelName, baseUrl: modelData.baseUrl } });
  const model = existingModel
    ? await prisma.llmModel.update({ where: { id: existingModel.id }, data: modelData })
    : await prisma.llmModel.create({ data: modelData });

  for (const a of seed.agents) {
    const data = {
      followupModelId: model.id,
      summaryModelId: model.id,
      analysisModelId: model.id,
      adviceModelId: model.id,
      prompts: a.prompts,
    };
    await prisma.agent.upsert({ where: { caseTypeId: a.id }, create: { caseTypeId: a.id, ...data }, update: data });
  }

  const lawyerIdByDemoId = new Map<string, string>();
  for (const l of seed.lawyers) {
    const data = {
      name: l.name,
      phone: l.phone,
      firm: l.firm,
      city: l.city,
      years: l.years,
      field: l.field,
      intro: l.intro,
      accept: l.accept.map((n) => caseIdByName.get(n)).filter((x): x is string => !!x),
      verified: l.verified,
      status: l.status as LawyerStatus,
      caseCount: l.cases,
      consultCount: l.consult,
      createdAt: toDate(l.regTime),
    };
    const row = await prisma.lawyer.upsert({ where: { id: l.id }, create: { id: l.id, ...data }, update: data });
    lawyerIdByDemoId.set(l.id, row.id);
  }

  const defaultLawyerId = lawyerIdByDemoId.get('LW001') ?? null;
  for (const d of seed.leads) {
    const caseType = seed.caseTypes.find((c) => c.id === d.case);
    const data = {
      lawyerId: defaultLawyerId,
      caseTypeId: d.case,
      caseName: caseType?.name ?? '',
      name: d.name,
      phone: d.phone.replace('****', '0000'),
      channel: d.channel,
      status: d.status as LeadStatus,
      unread: d.unread,
      summary: d.summary,
      formAnswers: d.formAnswers,
      followupQA: d.followupQA,
      transcript: d.transcript,
      submittedAt: toDate(d.time),
      processedAt: d.status === 'processed' ? toDate(d.time) : null,
    };
    await prisma.lead.upsert({ where: { leadNo: d.id }, create: { leadNo: d.id, ...data }, update: data });
  }

  const passwordHash = await bcrypt.hash(requireEnv('SEED_ADMIN_PASSWORD'), 10);
  const adminUsername = process.env.SEED_ADMIN_USERNAME || 'admin';
  for (const a of seed.accounts) {
    const username = a.role === 'superadmin' ? adminUsername : a.username;
    const data = {
      nickname: a.nickname,
      role: a.role as AdminRole,
      phone: a.phone,
      email: a.email,
      status: a.status as AccountStatus,
    };
    await prisma.adminAccount.upsert({
      where: { username },
      create: { username, passwordHash, ...data },
      update: data,
    });
  }

  console.log('种子数据写入完成：案型 %d、律师 %d、线索 %d、账号 %d、模型 1', seed.caseTypes.length, seed.lawyers.length, seed.leads.length, seed.accounts.length);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
