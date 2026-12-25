import { timingSafeEqual } from 'crypto';
import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { LlmModel } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ChatMessage, LlmClient, LlmError } from './llm-client';
import { AI_SCENES, SCENE_LABEL, type AiScene, type LeadSummary } from './ai.types';
import {
  ADVICE_RULES,
  ANALYSIS_RULES,
  CaseContext,
  contextMessage,
  END_MARK,
  FOLLOWUP_RULES,
  renderPrompt,
  SUMMARY_RULES,
} from './prompt';

const DEFAULT_PROMPTS: Record<AiScene, string> = {
  followup: '你是{case_name}方向的律师助手，请围绕关键事实一次只追问一个问题，语气温和专业。',
  summary: '请根据用户提供的{case_name}信息整理结构化案件摘要，不提供法律结论。',
  analysis: '请作为{case_name}律师，分析本案的法律关系、争议焦点与证据完整度，给出初步判断。',
  advice: '请针对本案给出清晰、可执行的行动建议，并提示相关法律风险与时效。',
};

const MIN_ROUNDS = 3;
const MAX_ROUNDS = 10;

export interface AgentOverrides {
  /** 试跑时只替换这一个场景的模型，不影响已保存的绑定 */
  scene?: AiScene;
  modelId?: string;
}

interface ResolvedAgent {
  caseTypeId: string;
  caseName: string;
  models: Partial<Record<AiScene, LlmModel>>;
  prompts: Record<AiScene, string>;
  followupRefs: string[];
}

const MODEL_RELATION = {
  followup: 'followupModel',
  summary: 'summaryModel',
  analysis: 'analysisModel',
  advice: 'adviceModel',
} as const;

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);

  private readonly jobs = new Map<string, Promise<LeadSummary>>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly llm: LlmClient,
    private readonly config: ConfigService,
  ) {}

  async resolveAgent(caseTypeId: string, overrides: AgentOverrides = {}): Promise<ResolvedAgent> {
    const caseType = await this.prisma.caseType.findUnique({
      where: { id: caseTypeId },
      include: { agent: { include: { followupModel: true, summaryModel: true, analysisModel: true, adviceModel: true } } },
    });
    if (!caseType) throw new NotFoundException('案件类型不存在');

    const models: Partial<Record<AiScene, LlmModel>> = {};
    for (const scene of AI_SCENES) {
      const bound = caseType.agent?.[MODEL_RELATION[scene]];
      if (bound) models[scene] = bound;
    }
    if (overrides.scene && overrides.modelId) {
      const picked = await this.prisma.llmModel.findUnique({ where: { id: overrides.modelId } });
      if (!picked) throw new BadRequestException('所选模型不存在');
      models[overrides.scene] = picked;
    }

    const saved = (caseType.agent?.prompts ?? {}) as Partial<Record<AiScene, string>>;
    const prompts = { ...DEFAULT_PROMPTS };
    for (const k of Object.keys(prompts) as AiScene[]) {
      if (saved[k]?.trim()) prompts[k] = saved[k]!;
    }
    return {
      caseTypeId: caseType.id,
      caseName: caseType.name,
      models,
      prompts,
      followupRefs: (caseType.followups as unknown as string[]) ?? [],
    };
  }

  maxFollowupRounds(agent: ResolvedAgent) {
    return Math.min(MAX_ROUNDS, Math.max(MIN_ROUNDS, agent.followupRefs.length));
  }

  /** 调用前同步校验，缺模型时在开始流式输出之前抛出 */
  private requireModel(agent: ResolvedAgent, scene: AiScene): LlmModel {
    const model = agent.models[scene];
    const label = SCENE_LABEL[scene];
    if (!model) throw new BadRequestException(`「${agent.caseName}」的${label}未绑定模型，请先在智能体管理中配置`);
    if (!model.enabled) throw new BadRequestException(`「${agent.caseName}」${label}绑定的模型 ${model.modelName} 已停用`);
    return model;
  }

  /** 产出下一个追问的文字片段；返回 null 表示追问结束 */
  followupStream(agent: ResolvedAgent, ctx: CaseContext, signal?: AbortSignal, promptOverride?: string) {
    return this.runFollowup(this.requireModel(agent, 'followup'), agent, ctx, signal, promptOverride);
  }

  private async *runFollowup(model: LlmModel, agent: ResolvedAgent, ctx: CaseContext, signal?: AbortSignal, promptOverride?: string): AsyncGenerator<string, string | null> {
    if (ctx.followupQA.length >= this.maxFollowupRounds(agent)) return null;

    const refs = agent.followupRefs.length
      ? '\n\n【参考追问清单】（可按实际情况调整措辞或跳过已知信息）\n' + agent.followupRefs.map((q, i) => `${i + 1}. ${q}`).join('\n')
      : '';
    const messages: ChatMessage[] = [
      { role: 'system', content: renderPrompt(promptOverride ?? agent.prompts.followup, ctx) + '\n' + FOLLOWUP_RULES },
      { role: 'user', content: contextMessage(ctx) + refs + '\n\n请提出下一个追问。' },
    ];

    // 先攒够能判断是否为 [END] 的长度再往外发，避免把结束标记的半截推给用户
    let full = '';
    let decided = false;
    const gen = this.llm.stream(model, messages, { scene: 'followup', caseTypeId: agent.caseTypeId, signal });
    for await (const delta of gen) {
      full += delta;
      if (decided) {
        yield delta;
        continue;
      }
      const trimmed = full.trimStart();
      if (trimmed.length < END_MARK.length && END_MARK.startsWith(trimmed)) continue;
      if (trimmed.startsWith(END_MARK)) return null;
      decided = true;
      yield trimmed;
    }
    const text = full.trim();
    if (!decided) {
      if (!text || text.startsWith(END_MARK)) return null;
      yield text;
    }
    return text;
  }

  summaryStream(agent: ResolvedAgent, ctx: CaseContext, signal?: AbortSignal, promptOverride?: string) {
    return this.runSummary(this.requireModel(agent, 'summary'), agent, ctx, signal, promptOverride);
  }

  private async *runSummary(model: LlmModel, agent: ResolvedAgent, ctx: CaseContext, signal?: AbortSignal, promptOverride?: string): AsyncGenerator<string, LeadSummary> {
    const messages: ChatMessage[] = [
      { role: 'system', content: renderPrompt(promptOverride ?? agent.prompts.summary, ctx) + '\n' + SUMMARY_RULES },
      { role: 'user', content: contextMessage(ctx) },
    ];
    const full = yield* this.llm.stream(model, messages, {
      scene: 'summary',
      caseTypeId: agent.caseTypeId,
      json: true,
      temperature: 0.3,
      signal,
    });
    return parseSummary(full);
  }

  textStream(scene: 'analysis' | 'advice', agent: ResolvedAgent, ctx: CaseContext, signal?: AbortSignal, promptOverride?: string) {
    return this.runText(this.requireModel(agent, scene), scene, agent, ctx, signal, promptOverride);
  }

  private async *runText(model: LlmModel, scene: 'analysis' | 'advice', agent: ResolvedAgent, ctx: CaseContext, signal?: AbortSignal, promptOverride?: string): AsyncGenerator<string, string> {
    const messages = this.textMessages(scene, agent, ctx, promptOverride);
    const full = yield* this.llm.stream(model, messages, { scene, caseTypeId: agent.caseTypeId, signal });
    return full.trim();
  }

  private textMessages(scene: 'analysis' | 'advice', agent: ResolvedAgent, ctx: CaseContext, promptOverride?: string): ChatMessage[] {
    const rules = scene === 'analysis' ? ANALYSIS_RULES : ADVICE_RULES;
    return [
      { role: 'system', content: renderPrompt(promptOverride ?? agent.prompts[scene], ctx) + '\n' + rules },
      { role: 'user', content: contextMessage(ctx, { withSummary: true, withAnalysis: scene === 'advice' }) },
    ];
  }

  /** 已有结论时直接返回；否则补齐分析与建议。同一条线索同时只跑一次。 */
  generateLeadAnalysis(leadId: string): Promise<LeadSummary> {
    const current = this.jobs.get(leadId);
    if (current) return current;
    const job = this.executeLeadAnalysis(leadId).finally(() => {
      if (this.jobs.get(leadId) === job) this.jobs.delete(leadId);
    });
    this.jobs.set(leadId, job);
    return job;
  }

  /**
   * 另起一个本机请求来跑分析。提交接口返回后云托管会停掉空闲实例上的后台任务，
   * 这个请求自己保持到模型返回，实例才会继续有 CPU。
   */
  scheduleLeadAnalysis(leadId: string) {
    const secret = this.config.get<string>('JWT_SECRET') || '';
    if (!secret) {
      this.logger.error(`线索 ${leadId} 分析任务未启动：缺少签名配置`);
      return;
    }
    const port = Number(process.env.PORT) || 80;
    void fetch(`http://127.0.0.1:${port}/internal/leads/${leadId}/analysis`, {
      method: 'POST',
      headers: { 'x-internal-key': secret },
    })
      .then((res) => {
        if (!res.ok) this.logger.error(`线索 ${leadId} 分析任务返回 ${res.status}`);
      })
      .catch((e) => {
        this.logger.error(`线索 ${leadId} 分析任务未启动：${e instanceof Error ? e.message : e}`);
      });
  }

  /** 等到分析请求已被接受。提交接口只等这一小段，不等模型生成。 */
  async waitUntilStarted(leadId: string) {
    const deadline = Date.now() + 2000;
    while (Date.now() < deadline) {
      const row = await this.prisma.lead.findUnique({ where: { id: leadId }, select: { analysisStatus: true } });
      if (row && row.analysisStatus !== 'pending') return;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }

  acceptsInternalKey(given: string | undefined) {
    const expected = this.config.get<string>('JWT_SECRET') || '';
    const left = Buffer.from(given || '');
    const right = Buffer.from(expected);
    return left.length > 0 && left.length === right.length && timingSafeEqual(left, right);
  }

  private async executeLeadAnalysis(leadId: string): Promise<LeadSummary> {
    const lead = await this.prisma.lead.findUnique({ where: { id: leadId } });
    if (!lead) throw new NotFoundException('线索不存在');
    const saved = (lead.summary ?? null) as LeadSummary | null;
    if (filled(saved?.conclusion) && filled(saved?.advice)) {
      if (lead.analysisStatus !== 'ready') {
        await this.prisma.lead.update({ where: { id: leadId }, data: { analysisStatus: 'ready', analysisError: '' } });
      }
      return saved!;
    }
    await this.prisma.lead.update({
      where: { id: leadId },
      data: { analysisStatus: 'running', analysisError: '', analysisStartedAt: new Date() },
    });
    try {
      if (!lead.caseTypeId) throw new BadRequestException('线索未关联案件类型，无法生成 AI 分析');
      const agent = await this.resolveAgent(lead.caseTypeId);
      const ctx: CaseContext = {
        caseName: agent.caseName,
        formAnswers: (lead.formAnswers as CaseContext['formAnswers']) ?? [],
        description: lead.description,
        followupQA: (lead.followupQA as CaseContext['followupQA']) ?? [],
        summary: saved,
      };
      if (!ctx.formAnswers.length && !ctx.description.trim() && !ctx.followupQA.length) {
        throw new BadRequestException('线索没有可供分析的内容');
      }

      const opts = { caseTypeId: agent.caseTypeId, leadId };
      if (!ctx.summary?.one_line) {
        const raw = await this.llm.complete(
          this.requireModel(agent, 'summary'),
          [
            { role: 'system', content: renderPrompt(agent.prompts.summary, ctx) + '\n' + SUMMARY_RULES },
            { role: 'user', content: contextMessage(ctx) },
          ],
          { ...opts, scene: 'summary', json: true, temperature: 0.3 },
        );
        ctx.summary = parseSummary(raw);
      }
      ctx.analysis = (await this.llm.complete(this.requireModel(agent, 'analysis'), this.textMessages('analysis', agent, ctx), { ...opts, scene: 'analysis' })).trim();
      const advice = (await this.llm.complete(this.requireModel(agent, 'advice'), this.textMessages('advice', agent, ctx), { ...opts, scene: 'advice' })).trim();
      const summary: LeadSummary = { ...ctx.summary!, conclusion: ctx.analysis, advice };
      await this.prisma.lead.update({
        where: { id: leadId },
        data: { summary: summary as object, analysisStatus: 'ready', analysisError: '' },
      });
      return summary;
    } catch (e) {
      const message = e instanceof LlmError || e instanceof Error ? e.message : '分析生成失败';
      await this.prisma.lead
        .update({ where: { id: leadId }, data: { analysisStatus: 'failed', analysisError: message.slice(0, 300) } })
        .catch(() => undefined);
      throw e;
    }
  }
}

function filled(value: unknown) {
  return typeof value === 'string' && value.trim().length > 0;
}

export function parseSummary(raw: string): LeadSummary {
  const text = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/```$/, '').trim();
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  let obj: Record<string, unknown>;
  try {
    obj = JSON.parse(start >= 0 && end > start ? text.slice(start, end + 1) : text);
  } catch {
    throw new LlmError('模型返回的摘要不是合法 JSON，请检查「案情摘要」提示词或调大最大 Token');
  }
  const str = (v: unknown) => (typeof v === 'string' ? v.trim() : Array.isArray(v) ? v.join('；') : v == null ? '' : String(v));
  const arr = (v: unknown) =>
    (Array.isArray(v) ? v : typeof v === 'string' && v.trim() ? v.split(/[\n；;]/) : []).map((x) => String(x).trim()).filter(Boolean);
  return {
    one_line: str(obj.one_line),
    timeline: arr(obj.timeline),
    dispute: str(obj.dispute),
    demand: str(obj.demand),
    evidence: arr(obj.evidence),
    missing: str(obj.missing),
    follow_questions: arr(obj.follow_questions),
  };
}
