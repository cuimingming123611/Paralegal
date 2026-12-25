import { AdminController } from '../auth/admin-controller.decorator';
import { BadRequestException, Body, Get, NotFoundException, Param, Post, Put, Res } from '@nestjs/common';
import type { Response } from 'express';
import { Type } from 'class-transformer';
import { IsIn, IsObject, IsOptional, IsString, MaxLength, ValidateNested } from 'class-validator';
import { AiInputDto, toContext } from '../../ai/ai-input.dto';
import { AiService, parseSummary } from '../../ai/ai.service';
import { pipeToSse } from '../../ai/pipe-sse';
import { openSse } from '../../common/sse';
import { PrismaService } from '../../prisma/prisma.service';
import { Roles } from '../auth/auth.decorators';

export const PROMPT_KINDS = ['followup', 'summary', 'analysis', 'advice'] as const;
export type PromptKind = (typeof PROMPT_KINDS)[number];
export type Prompts = Record<PromptKind, string>;

class PromptsDto {
  @IsString() @MaxLength(8000) followup: string;
  @IsString() @MaxLength(8000) summary: string;
  @IsString() @MaxLength(8000) analysis: string;
  @IsString() @MaxLength(8000) advice: string;
}

class SceneModelsDto {
  @IsOptional() @IsString() followup?: string | null;
  @IsOptional() @IsString() summary?: string | null;
  @IsOptional() @IsString() analysis?: string | null;
  @IsOptional() @IsString() advice?: string | null;
}

class UpdateAgentDto {
  @ValidateNested()
  @Type(() => SceneModelsDto)
  models: SceneModelsDto;

  @ValidateNested()
  @Type(() => PromptsDto)
  prompts: PromptsDto;
}

class TestSampleDto extends AiInputDto {
  @IsOptional() @IsObject()
  summary?: Record<string, unknown>;
}

class TestAgentDto {
  @IsIn(PROMPT_KINDS)
  scene: PromptKind;

  @IsOptional() @IsString() @MaxLength(8000)
  prompt?: string;

  @IsOptional() @IsString()
  modelId?: string;

  @IsOptional() @ValidateNested() @Type(() => TestSampleDto)
  sample?: TestSampleDto;
}

const MODEL_RELATION = {
  followup: 'followupModel',
  summary: 'summaryModel',
  analysis: 'analysisModel',
  advice: 'adviceModel',
} as const;

type BoundModel = { id: string; vendor: string; modelName: string; enabled: boolean } | null;

function sceneModels(agent: { followupModel?: BoundModel; summaryModel?: BoundModel; analysisModel?: BoundModel; adviceModel?: BoundModel } | null) {
  const out = {} as Record<PromptKind, BoundModel>;
  for (const k of PROMPT_KINDS) out[k] = agent?.[MODEL_RELATION[k]] ?? null;
  return out;
}

function modelIds(dto: SceneModelsDto) {
  const out = {} as Record<PromptKind, string | null>;
  for (const k of PROMPT_KINDS) out[k] = dto[k] || null;
  return out;
}

export function normalizePrompts(raw: unknown): Prompts {
  const p = (raw ?? {}) as Partial<Prompts>;
  return { followup: p.followup ?? '', summary: p.summary ?? '', analysis: p.analysis ?? '', advice: p.advice ?? '' };
}

@Roles('superadmin', 'operator')
@AdminController('agents')
export class AgentsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ai: AiService,
  ) {}

  @Get()
  async list() {
    const rows = await this.prisma.caseType.findMany({
      orderBy: [{ sort: 'asc' }, { createdAt: 'asc' }],
      include: {
        agent: {
          include: {
            followupModel: { select: { id: true, vendor: true, modelName: true, enabled: true } },
            summaryModel: { select: { id: true, vendor: true, modelName: true, enabled: true } },
            analysisModel: { select: { id: true, vendor: true, modelName: true, enabled: true } },
            adviceModel: { select: { id: true, vendor: true, modelName: true, enabled: true } },
          },
        },
      },
    });
    return rows.map((c) => {
      const prompts = normalizePrompts(c.agent?.prompts);
      return {
        caseTypeId: c.id,
        caseName: c.name,
        color: c.color,
        enabled: c.enabled,
        promptCount: PROMPT_KINDS.filter((k) => prompts[k].trim()).length,
        models: sceneModels(c.agent),
        updatedAt: c.agent?.updatedAt ?? null,
      };
    });
  }

  @Get(':caseTypeId')
  async detail(@Param('caseTypeId') caseTypeId: string) {
    const c = await this.prisma.caseType.findUnique({ where: { id: caseTypeId }, include: { agent: true } });
    if (!c) throw new NotFoundException('案件类型不存在');
    return {
      caseTypeId: c.id,
      caseName: c.name,
      models: {
        followup: c.agent?.followupModelId ?? null,
        summary: c.agent?.summaryModelId ?? null,
        analysis: c.agent?.analysisModelId ?? null,
        advice: c.agent?.adviceModelId ?? null,
      },
      prompts: normalizePrompts(c.agent?.prompts),
    };
  }

  /** 用当前编辑中（可未保存）的提示词和模型试跑，SSE 返回 delta / done / error */
  @Post(':caseTypeId/test')
  async test(@Param('caseTypeId') caseTypeId: string, @Body() dto: TestAgentDto, @Res() res: Response) {
    const agent = await this.ai.resolveAgent(caseTypeId, { scene: dto.scene, modelId: dto.modelId || undefined });
    const ctx = toContext(agent.caseName, dto.sample ?? {});
    if (!ctx.formAnswers.length && !ctx.description.trim()) throw new BadRequestException('请填写测试用的案情描述');
    ctx.summary = dto.sample?.summary ? parseSummary(JSON.stringify(dto.sample.summary)) : null;
    const prompt = dto.prompt?.trim() || undefined;
    const cancel = new AbortController();
    // 先创建生成器：模型未绑定会在这里抛出，此时还没有开始 SSE
    if (dto.scene === 'followup') {
      const gen = this.ai.followupStream(agent, ctx, cancel.signal, prompt);
      const sse = openSse(res);
      sse.signal.addEventListener('abort', () => cancel.abort());
      await pipeToSse(sse, gen, (question) => ({ result: question ?? '（模型判断信息已足够，追问结束）' }));
    } else if (dto.scene === 'summary') {
      const gen = this.ai.summaryStream(agent, ctx, cancel.signal, prompt);
      const sse = openSse(res);
      sse.signal.addEventListener('abort', () => cancel.abort());
      await pipeToSse(sse, gen, (summary) => ({ result: summary }));
    } else {
      const gen = this.ai.textStream(dto.scene, agent, ctx, cancel.signal, prompt);
      const sse = openSse(res);
      sse.signal.addEventListener('abort', () => cancel.abort());
      await pipeToSse(sse, gen, (text) => ({ result: text }));
    }
  }

  @Put(':caseTypeId')
  async update(@Param('caseTypeId') caseTypeId: string, @Body() dto: UpdateAgentDto) {
    if (!(await this.prisma.caseType.findUnique({ where: { id: caseTypeId } }))) throw new NotFoundException('案件类型不存在');
    const models = modelIds(dto.models);
    const ids = [...new Set(Object.values(models).filter((id): id is string => !!id))];
    if (ids.length) {
      const found = await this.prisma.llmModel.findMany({ where: { id: { in: ids } }, select: { id: true } });
      if (found.length !== ids.length) throw new BadRequestException('所选模型不存在');
    }
    const prompts = normalizePrompts(dto.prompts);
    const binding = {
      followupModelId: models.followup,
      summaryModelId: models.summary,
      analysisModelId: models.analysis,
      adviceModelId: models.advice,
      prompts,
    };
    await this.prisma.agent.upsert({
      where: { caseTypeId },
      create: { caseTypeId, ...binding },
      update: binding,
    });
    return this.detail(caseTypeId);
  }
}
