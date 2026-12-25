import type { LeadSummary } from './ai.types';

export interface CaseContext {
  caseName: string;
  formAnswers: { label: string; value: string }[];
  description: string;
  followupQA: { question: string; answer: string }[];
  summary?: LeadSummary | null;
  analysis?: string;
}

export function formatUserInput(ctx: CaseContext): string {
  const form = ctx.formAnswers.filter((f) => String(f.value ?? '').trim()).map((f) => `- ${f.label}：${f.value}`);
  return [
    form.length ? '【表单信息】\n' + form.join('\n') : '',
    ctx.description.trim() ? '【案情描述】\n' + ctx.description.trim() : '',
  ]
    .filter(Boolean)
    .join('\n\n');
}

export function formatDialogue(ctx: CaseContext): string {
  return ctx.followupQA.map((q, i) => `问${i + 1}：${q.question}\n答${i + 1}：${q.answer || '（用户跳过）'}`).join('\n');
}

/** 管理员写的提示词可用 {case_name} 等变量；未出现的变量照样放进用户消息，保证模型始终拿到完整上下文 */
export function renderPrompt(template: string, ctx: CaseContext): string {
  const vars: Record<string, string> = {
    case_name: ctx.caseName,
    user_input: formatUserInput(ctx),
    dialogue: formatDialogue(ctx),
    summary: ctx.summary ? JSON.stringify(ctx.summary, null, 2) : '',
  };
  return template.replace(/\{(case_name|user_input|dialogue|summary)\}/g, (_, k: string) => vars[k]);
}

export function contextMessage(ctx: CaseContext, opts: { withSummary?: boolean; withAnalysis?: boolean } = {}): string {
  const parts = [`【案件类型】${ctx.caseName}`, formatUserInput(ctx) || '【用户输入】（暂无）'];
  const dialogue = formatDialogue(ctx);
  if (dialogue) parts.push('【AI 追问记录】\n' + dialogue);
  if (opts.withSummary && ctx.summary) parts.push('【案情摘要】\n' + JSON.stringify(ctx.summary, null, 2));
  if (opts.withAnalysis && ctx.analysis) parts.push('【AI 分析结论】\n' + ctx.analysis);
  return parts.join('\n\n');
}

export const FOLLOWUP_RULES = `
输出要求：
1. 只输出下一个要问用户的问题本身，一句话，不超过 60 个字，不要编号、不要寒暄、不要解释。
2. 不要重复已经问过或用户已经回答过的内容。
3. 如果关键事实已经足够律师初步判断，只输出 [END]。`;

export const END_MARK = '[END]';

export const SUMMARY_RULES = `
请只输出一个 JSON 对象，不要输出任何其他文字，字段如下：
{
  "one_line": "一句话案情，不超过 50 字",
  "timeline": ["按时间顺序的关键事件，每条形如 2023-03 入职某公司"],
  "dispute": "主要争议",
  "demand": "客户诉求",
  "evidence": ["客户已有的证据"],
  "missing": "首次沟通需要核实的信息",
  "follow_questions": ["律师首次沟通建议追问的问题"]
}
用户没提到的信息留空字符串或空数组，不要编造。`;

export const ANALYSIS_RULES = `
请按下面六个小标题分节输出，全部使用纯文本，不要使用 Markdown 语法（不要 #、*、**、- 等符号），不要输出 JSON：
【一、案件定性】
【二、争议焦点】
【三、事实与证据评估】
【四、有利因素】
【五、不利因素与风险】
【六、初步结论】
每节的内容写在标题下一行，逐条罗列、每条独占一行；最后一节结束后另起一行，注明「以上分析仅供参考，不构成法律意见」。`;

export const ADVICE_RULES = `
请按下面四个小标题分节输出，全部使用纯文本，不要使用 Markdown 语法（不要 #、*、**、- 等符号），不要输出 JSON：
【一、需要补充了解的信息】
【二、需要提前准备的材料与证据】
【三、请当事人先做的事】
【四、需要避免的做法】
每节下用「1. 2. 3.」逐条罗列，每条独占一行；不超过 5 条/节，全文 500 字以内。`;
