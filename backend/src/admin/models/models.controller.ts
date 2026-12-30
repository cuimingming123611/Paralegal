import { AdminController } from '../auth/admin-controller.decorator';
import { Body, Delete, Get, Param, Patch, Post, Put } from '@nestjs/common';
import { LlmModel } from '@prisma/client';
import { IsBoolean, IsInt, IsNumber, IsOptional, IsString, IsUrl, Max, MaxLength, Min, MinLength } from 'class-validator';
import { encryptSecret, maskSecret } from '../../common/crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { Roles } from '../auth/auth.decorators';

export function toModelView(m: LlmModel) {
  const { apiKeyEnc: _, ...rest } = m;
  return rest;
}

class ModelBaseDto {
  @IsString()
  @MinLength(1)
  vendor: string;

  @IsString()
  @MinLength(1, { message: '模型名称不能为空' })
  modelName: string;

  @IsUrl({ require_tld: false, require_protocol: true }, { message: 'Base URL 需以 http(s):// 开头' })
  baseUrl: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(2)
  temperature?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(128000)
  maxTokens?: number;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  usage?: string;

  @IsOptional()
  @IsBoolean()
  enabled?: boolean;

  /** DeepSeek 思考模式。关闭后直接输出正文 */
  @IsOptional()
  @IsBoolean()
  thinking?: boolean;
}

class CreateModelDto extends ModelBaseDto {
  @IsString()
  @MinLength(8, { message: 'API Key 格式不正确' })
  apiKey: string;
}

class UpdateModelDto extends ModelBaseDto {
  /** 留空表示不修改已保存的 Key */
  @IsOptional()
  @IsString()
  apiKey?: string;
}

class EnabledDto {
  @IsBoolean()
  enabled: boolean;
}

function baseData(dto: ModelBaseDto) {
  return {
    vendor: dto.vendor,
    modelName: dto.modelName.trim(),
    baseUrl: dto.baseUrl.trim().replace(/\/+$/, ''),
    temperature: dto.temperature ?? 0.7,
    maxTokens: dto.maxTokens ?? 8192,
    usage: dto.usage ?? '',
    enabled: dto.enabled ?? true,
    thinking: dto.thinking ?? true,
  };
}

@AdminController('models')
export class ModelsController {
  constructor(private readonly prisma: PrismaService) {}

  @Roles('superadmin', 'operator')
  @Get()
  async list() {
    const rows = await this.prisma.llmModel.findMany({
      orderBy: { createdAt: 'asc' },
    });
    const bindings = await this.prisma.agent.findMany({
      select: { followupModelId: true, summaryModelId: true, analysisModelId: true, adviceModelId: true },
    });
    const agentCount = new Map<string, number>();
    for (const b of bindings) {
      for (const id of new Set([b.followupModelId, b.summaryModelId, b.analysisModelId, b.adviceModelId].filter((x): x is string => !!x))) {
        agentCount.set(id, (agentCount.get(id) ?? 0) + 1);
      }
    }
    return rows.map((m) => ({ ...toModelView(m), agentCount: agentCount.get(m.id) ?? 0 }));
  }

  @Roles('superadmin')
  @Post()
  async create(@Body() dto: CreateModelDto) {
    const key = dto.apiKey.trim();
    const row = await this.prisma.llmModel.create({
      data: { ...baseData(dto), apiKeyEnc: encryptSecret(key), apiKeyMask: maskSecret(key) },
    });
    return toModelView(row);
  }

  @Roles('superadmin')
  @Put(':id')
  async update(@Param('id') id: string, @Body() dto: UpdateModelDto) {
    const key = dto.apiKey?.trim();
    const row = await this.prisma.llmModel.update({
      where: { id },
      data: { ...baseData(dto), ...(key ? { apiKeyEnc: encryptSecret(key), apiKeyMask: maskSecret(key) } : {}) },
    });
    return toModelView(row);
  }

  @Roles('superadmin')
  @Patch(':id/enabled')
  async setEnabled(@Param('id') id: string, @Body() dto: EnabledDto) {
    return toModelView(await this.prisma.llmModel.update({ where: { id }, data: { enabled: dto.enabled } }));
  }

  /** 绑定该模型的智能体会变为「未绑定模型」 */
  @Roles('superadmin')
  @Delete(':id')
  async remove(@Param('id') id: string) {
    await this.prisma.llmModel.delete({ where: { id } });
    return { ok: true };
  }
}
