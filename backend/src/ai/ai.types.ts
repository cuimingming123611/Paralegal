export interface LeadSummary {
  one_line: string;
  timeline: string[];
  dispute: string;
  demand: string;
  evidence: string[];
  missing: string;
  follow_questions: string[];
  conclusion?: string;
  advice?: string;
}

export type AiScene = 'followup' | 'summary' | 'analysis' | 'advice';

export const AI_SCENES: AiScene[] = ['followup', 'summary', 'analysis', 'advice'];

export const SCENE_LABEL: Record<AiScene, string> = {
  followup: 'AI 追问',
  summary: '案情摘要',
  analysis: 'AI 分析',
  advice: 'AI 建议',
};
