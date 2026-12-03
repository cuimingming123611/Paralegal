import { createChannel, createChannelQrCode, listChannels } from '../../../../services/entry';
import type { ChannelKind, ChannelSummary } from '../../../../services/entry-contract';

const KIND_OPTIONS: Array<{ label: string; value: ChannelKind }> = [
  { label: '朋友圈', value: 'moments' },
  { label: '微信群', value: 'wechat_group' },
  { label: '视频号', value: 'video_channel' },
  { label: '小红书', value: 'xiaohongshu' },
  { label: '抖音', value: 'douyin' },
  { label: '线下', value: 'offline' },
  { label: '其他', value: 'custom' },
];

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : '操作失败，请稍后重试';
}

Page({
  data: {
    loading: true,
    creating: false,
    error: '',
    channels: [] as Array<ChannelSummary & { qrCodeUrl?: string }>,
    name: '',
    kind: 'moments' as ChannelKind,
    kindOptions: KIND_OPTIONS,
  },

  onShow() {
    void this.loadChannels();
  },

  async loadChannels() {
    this.setData({ loading: true, error: '' });
    try {
      const channels = await listChannels();
      this.setData({ channels });
    } catch (error) {
      this.setData({ error: errorMessage(error) });
    } finally {
      this.setData({ loading: false });
    }
  },

  onNameInput(event: WechatMiniprogram.Input) {
    this.setData({ name: event.detail.value, error: '' });
  },

  onKindChange(event: WechatMiniprogram.PickerChange) {
    const index = Number(event.detail.value);
    this.setData({ kind: this.data.kindOptions[index].value });
  },

  async create() {
    const name = this.data.name.trim();
    if (!name || this.data.creating) {
      this.setData({ error: '请输入渠道名称' });
      return;
    }
    this.setData({ creating: true, error: '' });
    try {
      await createChannel(name, this.data.kind);
      this.setData({ name: '' });
      await this.loadChannels();
    } catch (error) {
      this.setData({ error: errorMessage(error) });
    } finally {
      this.setData({ creating: false });
    }
  },

  async generateQrCode(event: WechatMiniprogram.TouchEvent) {
    const channelId = event.currentTarget.dataset.channelId as string;
    if (!channelId) return;
    this.setData({ error: '' });
    try {
      const result = await createChannelQrCode(channelId);
      this.setData({
        channels: this.data.channels.map((item) =>
          item.channelId === channelId ? { ...item, qrCodeUrl: result.qrCodeUrl } : item,
        ),
      });
    } catch (error) {
      this.setData({ error: errorMessage(error) });
    }
  },
  onShareAppMessage(options: WechatMiniprogram.Page.ICustomShareContent) {
    const channelId = options.target && options.target.dataset.channelId;
    const channel = this.data.channels.find((item) => item.channelId === channelId);
    if (!channel) {
      return { title: '律师个人主页', path: '/pages/public/lawyer-home/index' };
    }
    return {
      title: `${channel.name}｜律师个人主页`,
      path: `/pages/public/lawyer-home/index?entryCode=${channel.shareCode}`,
    };
  },
});