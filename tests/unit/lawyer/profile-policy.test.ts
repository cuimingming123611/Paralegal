import { describe, expect, it } from 'vitest';

import {
  getPublishEligibility,
  normalizeProfileInput,
  normalizeVerificationInput,
} from '../../../cloudfunctions/lawyer/profile.js';

const completeProfile = {
  displayName: ' 林律师 ',
  firmName: ' 上海示例律师事务所 ',
  city: '上海',
  practiceAreas: ['婚姻家事', ' 婚姻家事 ', '合同纠纷'],
  bio: '专注婚姻家事与合同争议。',
  contactPhone: '13800000000',
  enabledCaseTypes: ['婚姻家事', '合同纠纷'],
};

describe('lawyer profile publish policy', () => {
  it('allows a complete profile to publish without considering verification', () => {
    const result = getPublishEligibility(completeProfile);

    expect(result.canPublish).toBe(true);
    expect(result.missingFields).toEqual([]);
    expect(result.enabledCaseTypeCount).toBe(2);
    expect(result.verificationRequired).toBe(false);
  });

  it('returns every required field that is missing', () => {
    const result = getPublishEligibility({
      displayName: '',
      firmName: ' ',
      city: '',
      practiceAreas: [],
      bio: '',
      enabledCaseTypes: [],
    });

    expect(result.canPublish).toBe(false);
    expect(result.missingFields).toEqual([
      'displayName',
      'firmName',
      'city',
      'practiceAreas',
      'bio',
      'enabledCaseTypes',
    ]);
  });

  it('normalizes whitespace and removes duplicate list values', () => {
    const result = normalizeProfileInput(completeProfile);

    expect(result.displayName).toBe('林律师');
    expect(result.firmName).toBe('上海示例律师事务所');
    expect(result.practiceAreas).toEqual(['婚姻家事', '合同纠纷']);
    expect(result.enabledCaseTypes).toEqual(['婚姻家事', '合同纠纷']);
  });
});
describe('lawyer verification submission policy', () => {
  it('normalizes the license number before submission', () => {
    expect(normalizeVerificationInput({ lawyerLicenseNo: '  12345678  ' })).toEqual({
      lawyerLicenseNo: '12345678',
    });
  });

  it('returns an empty license number for malformed input', () => {
    expect(normalizeVerificationInput(null)).toEqual({ lawyerLicenseNo: '' });
  });
});