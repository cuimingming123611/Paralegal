export type ChannelKind =
  | 'official_account'
  | 'video_channel'
  | 'douyin'
  | 'xiaohongshu'
  | 'moments'
  | 'wechat_group'
  | 'offline'
  | 'custom';

export interface ChannelSummary {
  channelId: string;
  name: string;
  kind: ChannelKind;
  shareCode: string;
  status: 'active' | 'disabled';
  createdAt: string;
}

export interface ChannelShareResult {
  channel: ChannelSummary;
  sharePath: string;
  qrCodeAvailable: boolean;
}

export interface PublicLawyerProfile {
  lawyerCode: string;
  displayName: string;
  firmName: string;
  city: string;
  practiceAreas: string[];
  bio: string;
  avatarUrl: string | null;
  verified: boolean;
  verificationLabel: 'verified' | 'pending_verification' | 'unverified';
  intakeStatus: 'open' | 'paused';
  enabledCaseTypes: string[];
}

export interface EntryResolution {
  entrySessionId: string;
  lawyer: PublicLawyerProfile;
  channel: {
    channelId: string;
    name: string;
    kind: ChannelKind;
  };
}

export type EntryApiResult<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      error: {
        code: string;
        message: string;
        requestId: string;
      };
    };