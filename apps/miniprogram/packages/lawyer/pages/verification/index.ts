import {
  LawyerApiError,
  getLawyerProfile,
  submitLawyerVerification,
} from '../../../../services/lawyer';

function errorMessage(error: unknown): string {
  return error instanceof LawyerApiError || error instanceof Error
    ? error.message
    : '提交失败，请稍后重试';
}

Page({
  data: {
    loading: true,
    submitting: false,
    error: '',
    success: '',
    verificationStatus: 'not_submitted',
    statusLabel: '未提交',
    lawyerLicenseNo: '',
    canSubmit: true,
  },

  onLoad() {
    void this.loadStatus();
  },

  async loadStatus() {
    this.setData({ loading: true, error: '' });
    try {
      const profile = await getLawyerProfile();
      if (!profile) {
        this.setData({
          canSubmit: false,
          statusLabel: '请先完善律师资料',
        });
        return;
      }
      this.setData({
        verificationStatus: profile.verificationStatus,
        statusLabel: this.labelOf(profile.verificationStatus),
        canSubmit:
          profile.verificationStatus !== 'pending' && profile.verificationStatus !== 'verified',
      });
    } catch (error) {
      this.setData({ error: errorMessage(error) });
    } finally {
      this.setData({ loading: false });
    }
  },

  labelOf(status: string): string {
    const labels: Record<string, string> = {
      not_submitted: '未提交',
      pending: '待核验',
      verified: '已认证',
      rejected: '未通过，可重新提交',
    };
    return labels[status] || status;
  },

  onLicenseInput(event: WechatMiniprogram.Input) {
    this.setData({ lawyerLicenseNo: event.detail.value, error: '', success: '' });
  },

  async submit() {
    if (this.data.submitting || !this.data.canSubmit) {
      return;
    }
    const lawyerLicenseNo = this.data.lawyerLicenseNo.trim();
    if (!lawyerLicenseNo) {
      this.setData({ error: '请输入律师执业证号' });
      return;
    }

    this.setData({ submitting: true, error: '', success: '' });
    try {
      await submitLawyerVerification(lawyerLicenseNo);
      this.setData({
        verificationStatus: 'pending',
        statusLabel: '待核验',
        canSubmit: false,
        success: '认证材料已提交，审核结果会在下次进入时更新。',
      });
    } catch (error) {
      this.setData({ error: errorMessage(error) });
    } finally {
      this.setData({ submitting: false });
    }
  },
});