import type {
  LawyerApiResult,
  LawyerProfile,
  LawyerProfileInput,
  PublishProfileResult,
  VerificationSubmissionResult,
} from './lawyer-contract';
import { isLawyerProfile, isPublishProfileResult } from './lawyer-contract';

export class LawyerApiError extends Error {
  readonly code: string;
  readonly requestId: string;

  constructor(code: string, message: string, requestId: string) {
    super(message);
    this.name = 'LawyerApiError';
    this.code = code;
    this.requestId = requestId;
  }
}

function resultError(
  result: LawyerApiResult<unknown> | undefined,
  fallbackMessage: string,
): never {
  if (result && !result.ok) {
    throw new LawyerApiError(result.error.code, result.error.message, result.error.requestId);
  }
  throw new LawyerApiError('INTERNAL_ERROR', fallbackMessage, '');
}

export async function getLawyerProfile(): Promise<LawyerProfile | null> {
  const response = await wx.cloud.callFunction({
    name: 'lawyer',
    data: { action: 'getProfile' },
  });
  const result = response.result as LawyerApiResult<LawyerProfile | null> | undefined;
  if (!result || !result.ok) {
    resultError(result, '律师资料读取失败');
  }
  if (result.data !== null && !isLawyerProfile(result.data)) {
    throw new LawyerApiError('INTERNAL_ERROR', '律师资料格式不正确', '');
  }
  return result.data;
}

export async function saveLawyerProfile(input: LawyerProfileInput): Promise<LawyerProfile> {
  const response = await wx.cloud.callFunction({
    name: 'lawyer',
    data: { action: 'saveProfile', profile: input },
  });
  const result = response.result as LawyerApiResult<LawyerProfile> | undefined;
  if (!result || !result.ok) {
    resultError(result, '律师资料保存失败');
  }
  if (!isLawyerProfile(result.data)) {
    throw new LawyerApiError('INTERNAL_ERROR', '律师资料格式不正确', '');
  }
  return result.data;
}

export async function publishLawyerProfile(
  input: LawyerProfileInput,
): Promise<PublishProfileResult> {
  const response = await wx.cloud.callFunction({
    name: 'lawyer',
    data: { action: 'publishProfile', profile: input },
  });
  const result = response.result as LawyerApiResult<PublishProfileResult> | undefined;
  if (!result || !result.ok) {
    resultError(result, '主页发布失败');
  }
  if (!isPublishProfileResult(result.data)) {
    throw new LawyerApiError('INTERNAL_ERROR', '发布结果格式不正确', '');
  }
  return result.data;
}
export async function submitLawyerVerification(
  lawyerLicenseNo: string,
): Promise<VerificationSubmissionResult> {
  const response = await wx.cloud.callFunction({
    name: 'lawyer',
    data: {
      action: 'submitVerification',
      verification: { lawyerLicenseNo },
    },
  });
  const result = response.result as LawyerApiResult<VerificationSubmissionResult> | undefined;
  if (!result || !result.ok) {
    resultError(result, '认证材料提交失败');
  }
  if (!isVerificationSubmissionResult(result.data)) {
    throw new LawyerApiError('INTERNAL_ERROR', '认证提交结果格式不正确', '');
  }
  return result.data;
}
export async function updateLawyerAvatar(avatarUrl: string): Promise<string | null> {
  const response = await wx.cloud.callFunction({
    name: 'lawyer',
    data: { action: 'updateAvatar', avatarUrl },
  });
  const result = response.result as LawyerApiResult<{ avatarUrl: string | null }> | undefined;
  if (!result || !result.ok) {
    resultError(result, '头像保存失败');
  }
  return result.data.avatarUrl;
}