import type { SessionIdentity } from '../services/auth-contract';

declare global {
  interface IAppOption {
    globalData: {
      cloudReady: boolean;
      session: SessionIdentity | null;
    };
  }
}

export {};