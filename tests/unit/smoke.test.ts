import { describe, expect, it } from 'vitest';
import { appName } from '../../src/index.js';

describe('project scaffold', () => {
  it('exposes the application name', () => {
    expect(appName).toBe('Paralegal');
  });
});
