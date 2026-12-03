import { describe, expect, it } from 'vitest';
import { CLOUD_ENV_ID, hasCloudEnvId } from '../../../apps/miniprogram/config/cloud-env.js';
import {
  isSessionIdentity,
  type SessionIdentity,
} from '../../../apps/miniprogram/services/auth-contract.js';

describe('foundation auth contract', () => {
  it('requires a configured CloudBase environment id', () => {
    expect(CLOUD_ENV_ID).toBe('related-locust-d3gmlhtu4538143ea');
    expect(hasCloudEnvId()).toBe(true);
  });

  it('accepts a valid session identity', () => {
    const session: SessionIdentity = {
      userId: 'user_1',
      role: 'lawyer',
      lawyerId: 'lawyer_1',
    };

    expect(isSessionIdentity(session)).toBe(true);
  });

  it('rejects an invalid role', () => {
    expect(
      isSessionIdentity({
        userId: 'user_1',
        role: 'owner',
        lawyerId: null,
      }),
    ).toBe(false);
  });

  it('rejects a missing user id', () => {
    expect(
      isSessionIdentity({
        userId: '',
        role: 'client',
        lawyerId: null,
      }),
    ).toBe(false);
  });
});