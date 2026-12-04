import { resolveEntry, trackEntryEvent } from '../../../services/entry';
import type { EntryResolution } from '../../../services/entry-contract';

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : '入口暂时不可用';
}

Page({
  data: {
    loading: true,
    error: '',
    lawyer: null as EntryResolution['lawyer'] | null,
    channelName: '',
    verificationText: '',
    entryCode: '',
    showTimelineGuide: false,
    avatarInitial: '律',
    primaryCaseType: '',
  },

  onLoad(options: Record<string, string | undefined>) {
    wx.showShareMenu({ menus: ['shareAppMessage', 'shareTimeline'] });
    const entryCode = options.entryCode;
    this.setData({ entryCode, showTimelineGuide: options.share === 'timeline' });
    if (!entryCode) {
      this.setData({ loading: false, error: '请从律师分享的入口进入' });
      return;
    }
    void this.loadEntry(entryCode);
  },

  startIntake(event: WechatMiniprogram.TouchEvent) {
    const caseType = event.currentTarget.dataset.caseType as string;
    if (!caseType || !this.data.entryCode) return;
    wx.navigateTo({
      url: `/pages/intake/index?entryCode=${encodeURIComponent(this.data.entryCode)}&caseType=${encodeURIComponent(caseType)}`,
    });
  },

  async loadEntry(entryCode: string) {
    this.setData({ loading: true, error: '' });
    try {
      const resolution = await resolveEntry(entryCode);
      const verificationText =
        resolution.lawyer.verificationLabel === 'verified'
          ? '已认证律师'
          : resolution.lawyer.verificationLabel === 'pending_verification'
            ? '律师资料待核验'
            : '未认证律师';
      void trackEntryEvent(resolution.entrySessionId, 'professional_page_view').catch(() => undefined);

      this.setData({
        lawyer: resolution.lawyer,
        avatarInitial: resolution.lawyer.displayName.slice(0, 1) || '律',
        primaryCaseType: resolution.lawyer.enabledCaseTypes[0] || '',
        channelName: resolution.channel.name,
        verificationText,
      });
    } catch (error) {
      this.setData({ error: errorMessage(error) });
    } finally {
      this.setData({ loading: false });
    }
  },
});