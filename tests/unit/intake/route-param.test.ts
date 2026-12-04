import { describe, expect, it } from 'vitest';
import { decodeRouteParam } from '../../../apps/miniprogram/services/intake-contract';

describe('decodeRouteParam', () => {
  it('decodes a URL-encoded Chinese case type', () => {
    expect(decodeRouteParam('%E5%A9%9A%E5%A7%BB%E5%AE%B6%E4%BA%8B')).toBe('婚姻家事');
  });

  it('keeps an already decoded case type unchanged', () => {
    expect(decodeRouteParam('合同纠纷')).toBe('合同纠纷');
  });

  it('keeps malformed encoded input instead of throwing', () => {
    expect(decodeRouteParam('%E0%A4%A')).toBe('%E0%A4%A');
  });

  it('normalizes a missing option to an empty string', () => {
    expect(decodeRouteParam(undefined)).toBe('');
  });
});