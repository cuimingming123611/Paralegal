import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsOptional, IsString, MaxLength, ValidateNested } from 'class-validator';
import type { CaseContext } from './prompt';

class FormAnswerDto {
  @IsString() @MaxLength(50) label: string;
  @IsString() @MaxLength(2000) value: string;
}

class FollowupQADto {
  @IsString() @MaxLength(500) question: string;
  @IsString() @MaxLength(2000) answer: string;
}

export class AiInputDto {
  @IsOptional() @IsArray() @ArrayMaxSize(50) @ValidateNested({ each: true }) @Type(() => FormAnswerDto)
  formAnswers?: FormAnswerDto[];

  @IsOptional() @IsString() @MaxLength(5000)
  description?: string;

  @IsOptional() @IsArray() @ArrayMaxSize(10) @ValidateNested({ each: true }) @Type(() => FollowupQADto)
  followupQA?: FollowupQADto[];
}

export function toContext(caseName: string, dto: AiInputDto): CaseContext {
  return {
    caseName,
    formAnswers: dto.formAnswers ?? [],
    description: dto.description ?? '',
    followupQA: dto.followupQA ?? [],
  };
}
