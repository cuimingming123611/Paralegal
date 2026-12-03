import type {
  ChannelKind,
  ChannelShareResult,
  ChannelSummary,
  EntryApiResult,
  EntryResolution,
} from './entry-contract';

export class EntryApiError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = 'EntryApiError';
    this.code = code;
  }
}

async function callEntry<T>(data: Record<string, unknown>, fallback: string): Promise<T> {
  const response = await wx.cloud.callFunction({ name: 'entry', data });
  const result = response.result as EntryApiResult<T> | undefined;
  if (!result || !result.ok) {
    throw new EntryApiError(
      result && !result.ok ? result.error.code : 'INTERNAL_ERROR',
      result && !result.ok ? result.error.message : fallback,
    );
  }
  return result.data;
}

export function listChannels(): Promise<ChannelSummary[]> {
  return callEntry({ action: 'listChannels' }, '渠道读取失败');
}

export function createChannel(name: string, kind: ChannelKind): Promise<ChannelShareResult> {
  return callEntry({ action: 'createChannel', name, kind }, '渠道创建失败');
}

export function resolveEntry(entryCode: string): Promise<EntryResolution> {
  return callEntry({ action: 'resolveEntry', entryCode }, '入口解析失败');
}
export async function trackEntryEvent(
  entrySessionId: string,
  eventName: 'professional_page_view' | 'channel_page_view' | 'case_type_click',
  caseType: string | null = null,
): Promise<void> {
  await callEntry(
    { action: 'trackEvent', entrySessionId, eventName, caseType },
    '访问事件记录失败',
  );
}
export function createChannelQrCode(
  channelId: string,
): Promise<{ qrCodeAvailable: boolean; qrCodeUrl: string }> {
  return callEntry({ action: 'createQrCode', channelId }, '小程序码生成失败');
}