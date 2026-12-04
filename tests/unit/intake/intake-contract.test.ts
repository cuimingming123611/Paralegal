import { describe, expect, it } from 'vitest';
import { missingRequiredFieldLabels } from '../../../apps/miniprogram/services/intake-contract';

const fields = [
  { id: 'brief', label: '核心问题', type: 'textarea' as const, required: true },
  { id: 'keyFacts', label: '关键经过', type: 'textarea' as const, required: true },
  { id: 'optional', label: '其他信息', type: 'textarea' as const, required: false },
];

describe('missingRequiredFieldLabels', () => {
  it('returns labels for empty required fields only', () => {
    expect(missingRequiredFieldLabels(fields, { brief: '已有内容', keyFacts: '   ' })).toEqual(['关键经过']);
  });

  it('returns an empty list when all required fields are filled', () => {
    expect(missingRequiredFieldLabels(fields, { brief: '已有内容', keyFacts: '事实经过' })).toEqual([]);
  });
});