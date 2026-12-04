const FOLLOW_UP_FALLBACK = {
  brief: '请用一句话说明你最希望律师了解的核心问题。',
  keyFacts: '请补充关键时间、人物、行为和沟通过程。',
  desiredOutcome: '请说明你希望律师协助你解决什么，以及目前最担心的问题。',
  additionalFacts: '还有哪些情况希望律师在面谈前提前了解？',
};

function parseModelJson(content) {
  const text = typeof content === 'string' ? content.trim() : '';
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) throw new Error('MODEL_OUTPUT_NOT_JSON');
  return JSON.parse(match[0]);
}

function sanitizeAnswers(answers) {
  if (!answers || typeof answers !== 'object' || Array.isArray(answers)) return {};
  return Object.fromEntries(
    Object.entries(answers)
      .filter(([key, value]) => typeof key === 'string' && typeof value === 'string')
      .slice(0, 30)
      .map(([key, value]) => [key.slice(0, 60), value.trim().slice(0, 2000)]),
  );
}

function buildFollowUpMessages(settings, draft) {
  const businessPrompt = typeof settings.followUpPrompt === 'string' ? settings.followUpPrompt.trim() : '';
  return [
    {
      role: 'system',
      content: `${businessPrompt}\n\n固定安全规则：只整理事实，不提供法律意见，不预测案件结果，不编造事实，不使用输入之外的信息。只返回 JSON：{"question":"","targetField":""}。不要输出 Markdown。`,
    },
    {
      role: 'user',
      content: JSON.stringify({ caseType: draft.caseType || '', answers: sanitizeAnswers(draft.answers) }),
    },
  ];
}

function buildSummaryMessages(settings, draft) {
  const businessPrompt = typeof settings.summaryPrompt === 'string' ? settings.summaryPrompt.trim() : '';
  return [
    {
      role: 'system',
      content: `${businessPrompt}\n\n固定安全规则：只整理用户提供的事实，不提供法律意见，不预测案件结果，不编造事实。只返回 JSON：{"facts":"","timeline":"","disputedPoints":"","missingInformation":[]}。不要输出 Markdown。`,
    },
    {
      role: 'user',
      content: JSON.stringify({ caseType: draft.caseType || '', answers: sanitizeAnswers(draft.answers) }),
    },
  ];
}

function normalizeFollowUp(value) {
  if (!value || typeof value !== 'object') return null;
  const question = typeof value.question === 'string' ? value.question.trim().slice(0, 500) : '';
  if (!question) return null;
  const candidate = typeof value.targetField === 'string' ? value.targetField.trim() : '';
  const targetField = /^[A-Za-z][A-Za-z0-9_]{0,59}$/.test(candidate) ? candidate : 'aiFollowUpAnswer';
  return { question, targetField };
}

function fallbackSummary(answers) {
  const safe = sanitizeAnswers(answers);
  return {
    facts: safe.brief || safe.keyFacts || '',
    timeline: safe.keyFacts || '',
    disputedPoints: safe.desiredOutcome || '',
    missingInformation: ['brief', 'keyFacts', 'desiredOutcome'].filter((key) => !safe[key]),
  };
}

function normalizeSummary(value, answers) {
  const fallback = fallbackSummary(answers);
  if (!value || typeof value !== 'object') return fallback;
  return {
    facts: typeof value.facts === 'string' ? value.facts.trim().slice(0, 4000) : fallback.facts,
    timeline: typeof value.timeline === 'string' ? value.timeline.trim().slice(0, 4000) : fallback.timeline,
    disputedPoints: typeof value.disputedPoints === 'string'
      ? value.disputedPoints.trim().slice(0, 4000)
      : fallback.disputedPoints,
    missingInformation: Array.isArray(value.missingInformation)
      ? value.missingInformation.filter((item) => typeof item === 'string').slice(0, 20).map((item) => item.slice(0, 100))
      : fallback.missingInformation,
  };
}

function fallbackFollowUp(answers) {
  const safe = sanitizeAnswers(answers);
  const missing = ['brief', 'keyFacts', 'desiredOutcome'].find((key) => !safe[key]);
  const targetField = missing || 'additionalFacts';
  return { question: FOLLOW_UP_FALLBACK[targetField], targetField };
}

module.exports = {
  buildFollowUpMessages,
  buildSummaryMessages,
  fallbackFollowUp,
  fallbackSummary,
  normalizeFollowUp,
  normalizeSummary,
  parseModelJson,
  sanitizeAnswers,
};