import { describe, expect, it } from 'vitest';
import {
  isLawyerProfile,
  isPublishProfileResult,
} from '../../../apps/miniprogram/services/lawyer-contract';

const profile = {
  lawyerId: 'lawyer-1',
  displayName: '林律师',
  firmName: '示例律所',
  city: '上海',
  practiceAreas: ['婚姻家事'],
  bio: '示例简介',
  avatarUrl: null,
  contactPhone: null,
  accountStatus: 'active',
  verificationStatus: 'not_submitted',
  profileStatus: 'published',
  intakeStatus: 'open',
  enabledCaseTypes: ['婚姻家事'],
  publishedAt: '2026-12-03T10:00:00.000Z',
};

describe('lawyer client contract', () => {
  it('accepts a valid lawyer profile', () => {
    expect(isLawyerProfile(profile)).toBe(true);
  });

  it('rejects malformed profile data', () => {
    expect(isLawyerProfile({ ...profile, practiceAreas: '婚姻家事' })).toBe(false);
    expect(isLawyerProfile(null)).toBe(false);
  });

  it('accepts a valid publish result', () => {
    expect(
      isPublishProfileResult({
        profileStatus: 'published',
        publishedAt: '2026-12-03T10:00:00.000Z',
        verificationStatus: 'not_submitted',
        verifiedBadge: false,
      }),
    ).toBe(true);
  });
});