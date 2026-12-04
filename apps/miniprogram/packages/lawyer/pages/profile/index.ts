import { login } from '../../../../services/auth';
import {
  LawyerApiError,
  getLawyerProfile,
  publishLawyerProfile,
  saveLawyerProfile,
  updateLawyerAvatar,
} from '../../../../services/lawyer';
import type { LawyerProfile, LawyerProfileInput } from '../../../../services/lawyer-contract';

const CASE_OPTIONS = [
  { label: '婚姻家事', value: '婚姻家事' },
  { label: '劳动纠纷', value: '劳动纠纷' },
  { label: '合同纠纷', value: '合同纠纷' },
  { label: '民间借贷', value: '民间借贷' },
  { label: '交通事故', value: '交通事故' },
];

const REQUIRED_FIELD_LABELS: Record<string, string> = {
  displayName: '姓名',
  firmName: '律所',
  city: '城市',
  practiceAreas: '擅长领域',
  bio: '个人简介',
  enabledCaseTypes: '可接案型',
};

function splitInput(value: string): string[] {
  return value
    .split(/[,，\n]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function errorMessage(error: unknown): string {
  if (error instanceof LawyerApiError) {
    return error.message;
  }
  return error instanceof Error ? error.message : '操作失败，请稍后重试';
}

Page({
  data: {
    loading: true,
    saving: false,
    publishing: false,
    error: '',
    success: '',
    avatarUrl: '',
    uploadingAvatar: false,
    displayName: '',
    firmName: '',
    city: '',
    practiceAreasText: '',
    bio: '',
    contactPhone: '',
    caseOptions: CASE_OPTIONS.map((item) => ({ ...item, checked: false })),
  },

  onLoad() {
    void this.loadProfile();
  },

  async loadProfile() {
    this.setData({ loading: true, error: '' });
    try {
      const profile = await getLawyerProfile();
      if (profile) {
        this.applyProfile(profile);
      }
    } catch (error) {
      this.setData({ error: errorMessage(error) });
    } finally {
      this.setData({ loading: false });
    }
  },

  applyProfile(profile: LawyerProfile) {
    this.setData({
      avatarUrl: profile.avatarUrl || '',
      displayName: profile.displayName,
      firmName: profile.firmName,
      city: profile.city,
      practiceAreasText: profile.practiceAreas.join('、'),
      bio: profile.bio,
      contactPhone: profile.contactPhone || '',
      caseOptions: CASE_OPTIONS.map((item) => ({
        ...item,
        checked: profile.enabledCaseTypes.includes(item.value),
      })),
    });
  },

  async chooseAvatar() {
    if (this.data.uploadingAvatar) return;
    try {
      const media = await wx.chooseMedia({
        count: 1,
        mediaType: ['image'],
        sourceType: ['album', 'camera'],
        sizeType: ['compressed'],
      });
      const tempFilePath = media.tempFiles[0] && media.tempFiles[0].tempFilePath;
      if (!tempFilePath) return;
      this.setData({ uploadingAvatar: true, error: '', success: '' });
      const extension = tempFilePath.split('.').pop() || 'jpg';
      const cloudPath = `lawyer-avatars/${Date.now()}-${Math.random().toString(36).slice(2)}.${extension}`;
      const uploaded = await wx.cloud.uploadFile({ cloudPath, filePath: tempFilePath });
      const avatarUrl = await updateLawyerAvatar(uploaded.fileID);
      this.setData({ avatarUrl: avatarUrl || uploaded.fileID, success: '头像已更新' });
    } catch (error) {
      this.setData({ error: errorMessage(error) });
    } finally {
      this.setData({ uploadingAvatar: false });
    }
  },
  onFieldInput(event: WechatMiniprogram.Input) {
    const field = event.currentTarget.dataset.field as string;
    if (!field) {
      return;
    }
    this.setData({ [field]: event.detail.value, error: '', success: '' });
  },

  onCaseTypeChange(event: WechatMiniprogram.CheckboxGroupChange) {
    const selected = event.detail.value;
    this.setData({
      caseOptions: this.data.caseOptions.map((item) => ({
        ...item,
        checked: selected.includes(item.value),
      })),
      error: '',
      success: '',
    });
  },

  buildInput(): LawyerProfileInput {
    return {
      displayName: this.data.displayName.trim(),
      firmName: this.data.firmName.trim(),
      city: this.data.city.trim(),
      practiceAreas: splitInput(this.data.practiceAreasText),
      bio: this.data.bio.trim(),
      contactPhone: this.data.contactPhone.trim() || null,
      enabledCaseTypes: this.data.caseOptions
        .filter((item) => item.checked)
        .map((item) => item.value),
    };
  },

  async saveDraft(): Promise<void> {
    if (this.data.saving || this.data.publishing) {
      return;
    }

    this.setData({ saving: true, error: '', success: '' });
    try {
      const profile = await saveLawyerProfile(this.buildInput());
      this.applyProfile(profile);
      await login({ force: true });
      this.setData({ success: '草稿已保存' });
    } catch (error) {
      this.setData({ error: errorMessage(error) });
    } finally {
      this.setData({ saving: false });
    }
  },

  async publish(): Promise<void> {
    if (this.data.saving || this.data.publishing) {
      return;
    }

    this.setData({ publishing: true, error: '', success: '' });
    try {
      await publishLawyerProfile(this.buildInput());
      await login({ force: true });
      wx.showToast({ title: '主页已发布', icon: 'success' });
      setTimeout(() => wx.navigateBack(), 500);
    } catch (error) {
      if (
        error instanceof LawyerApiError &&
        error.code === 'PROFILE_INCOMPLETE'
      ) {
        const missing = error.message
          .replace('请先完善必填资料：', '')
          .split(',')
          .map((field) => REQUIRED_FIELD_LABELS[field.trim()] || field.trim());
        this.setData({ error: `请完善：${missing.join('、')}` });
      } else {
        this.setData({ error: errorMessage(error) });
      }
    } finally {
      this.setData({ publishing: false });
    }
  },

  goHome() {
    wx.navigateBack();
  },
});