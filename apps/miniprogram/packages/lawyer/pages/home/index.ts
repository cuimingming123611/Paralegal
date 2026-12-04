import { login } from '../../../../services/auth';
import type { SessionIdentity, UserRole } from '../../../../services/auth-contract';
import { getLawyerProfile } from '../../../../services/lawyer';
import type { LawyerProfile } from '../../../../services/lawyer-contract';

const ROLE_LABELS: Record<UserRole, string> = {
  client: '客户',
  lawyer: '律师',
  admin: '管理员',
};

const PROFILE_STATUS_LABELS: Record<string, string> = {
  draft: '草稿',
  published: '已发布',
  offline: '已下线',
};

const VERIFICATION_LABELS: Record<string, string> = {
  not_submitted: '未认证',
  pending: '资料待核验',
  verified: '已认证',
  rejected: '认证未通过',
};

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : '登录失败，请稍后重试';
}

Page({
  data: {
    authStatus: 'loading' as 'loading' | 'ready' | 'failed',
    authError: '',
    roleLabel: '',
    hasProfile: false,
    displayName: '',
    profileStatus: '未发布',
    verificationStatus: '未提交',
    publishedHint: '完善资料后即可发布主页，无需等待认证。',
  },

  onLoad() {
    void this.ensureAuth();
  },

  onShow() {
    if (this.data.authStatus === 'ready') {
      void this.loadProfile();
    }
  },

  async ensureAuth(force = false) {
    this.setData({
      authStatus: 'loading',
      authError: '',
    });

    try {
      const session: SessionIdentity = await login({ force });
      this.setData({
        authStatus: 'ready',
        roleLabel: ROLE_LABELS[session.role],
      });
      await this.loadProfile();
    } catch (error) {
      this.setData({
        authStatus: 'failed',
        authError: errorMessage(error),
      });
    }
  },

  async loadProfile() {
    try {
      const profile = await getLawyerProfile();
      this.applyProfile(profile);
    } catch (error) {
      this.setData({ authError: errorMessage(error) });
    }
  },

  applyProfile(profile: LawyerProfile | null) {
    if (!profile) {
      this.setData({
        hasProfile: false,
        displayName: '',
        profileStatus: '未发布',
        verificationStatus: '未提交',
        publishedHint: '完善资料后即可发布主页，无需等待认证。',
      });
      return;
    }

    const published = profile.profileStatus === 'published';
    this.setData({
      hasProfile: true,
      displayName: profile.displayName,
      profileStatus: PROFILE_STATUS_LABELS[profile.profileStatus] || profile.profileStatus,
      verificationStatus:
        VERIFICATION_LABELS[profile.verificationStatus] || profile.verificationStatus,
      publishedHint: published
        ? '主页已经发布，客户可通过你的专属入口访问。'
        : '资料可随时修改，发布后仍可继续更新。',
    });
  },

  openProfile() {
    wx.navigateTo({ url: '/packages/lawyer/pages/profile/index' });
  },

  openLeads() {
    wx.navigateTo({ url: '/packages/lawyer/pages/leads/index' });
  },

  openChannels() {
    wx.navigateTo({ url: '/packages/lawyer/pages/channels/index' });
  },

  openVerification() {
    wx.navigateTo({ url: '/packages/lawyer/pages/verification/index' });
  },

  onRetryLogin() {
    void this.ensureAuth(true);
  },
});