import { describe, expect, it } from 'vitest';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const aiRuntime = require('../../../cloudfunctions/intake/ai-runtime.js');

describe('intake AI runtime', () => {
  it('parses JSON wrapped in a markdown code fence', () => {
    expect(aiRuntime.parseModelJson('```json\n{"facts":"事实"}\n```')).toEqual({ facts: '事实' });
  });

  it('uses the configured prompts and sanitizes answers', () => {
    const messages = aiRuntime.buildSummaryMessages(
      { summaryPrompt: '后台摘要提示词' },
      { caseType: '婚姻家事', answers: { brief: '问题', ignored: 123 } },
    );
    expect(messages[0].content).toContain('后台摘要提示词');
    expect(messages[0].content).toContain('不提供法律意见');
    expect(messages[1].content).toContain('问题');
    expect(messages[1].content).not.toContain('ignored');
  });

  it('falls back to the first missing intake field', () => {
    expect(aiRuntime.fallbackFollowUp({ brief: '已有问题' })).toEqual({
      question: '请补充关键时间、人物、行为和沟通过程。',
      targetField: 'keyFacts',
    });
  });

  it('normalizes malformed summary output to a safe fallback', () => {
    expect(aiRuntime.normalizeSummary(null, { brief: '事实摘要', desiredOutcome: '希望解决' })).toMatchObject({
      facts: '事实摘要',
      disputedPoints: '希望解决',
      missingInformation: ['keyFacts'],
    });
  });
});