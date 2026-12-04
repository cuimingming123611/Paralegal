export type AccountStatus = 'active' | 'disabled';
export type VerificationStatus = 'not_submitted' | 'pending' | 'verified' | 'rejected';
export type ProfileStatus = 'draft' | 'published' | 'offline';
export type IntakeStatus = 'open' | 'paused';

export interface LawyerProfile {
  lawyerId: string;
  displayName: string;
  firmName: string;
  city: string;
  practiceAreas: string[];
  bio: string;
  avatarUrl: string | null;
  contactPhone: string | null;
  accountStatus: AccountStatus;
  verificationStatus: VerificationStatus;
  profileStatus: ProfileStatus;
  intakeStatus: IntakeStatus;
  enabledCaseTypes: string[];
  publishedAt: string | null;
}

export interface LawyerProfileInput {
  displayName: string;
  firmName: string;
  city: string;
  practiceAreas: string[];
  bio: string;
  avatarUrl: string | null;
  contactPhone: string | null;
  enabledCaseTypes: string[];
}

export interface PublishProfileResult {
  profileStatus: 'published';
  publishedAt: string;
  verificationStatus: VerificationStatus;
  verifiedBadge: boolean;
}


export interface VerificationSubmissionResult {
  verificationStatus: 'pending';
  submittedAt: string;
}
export type LawyerErrorCode =
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'PROFILE_INCOMPLETE'
  | 'ACCOUNT_DISABLED'
  | 'INVALID_INPUT'
  | 'CONFIGURATION_ERROR'
  | 'INTERNAL_ERROR';

export type LawyerApiResult<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      error: {
        code: LawyerErrorCode;
        message: string;
        requestId: string;
      };
    };

export function isLawyerProfile(value: unknown): value is LawyerProfile {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const profile = value as Record<string, unknown>;
  return (
    typeof profile.lawyerId === 'string' &&
    typeof profile.displayName === 'string' &&
    typeof profile.firmName === 'string' &&
    typeof profile.city === 'string' &&
    Array.isArray(profile.practiceAreas) &&
    typeof profile.bio === 'string' &&
    (profile.avatarUrl === null || typeof profile.avatarUrl === 'string') &&
    (profile.contactPhone === null || typeof profile.contactPhone === 'string') &&
    typeof profile.accountStatus === 'string' &&
    typeof profile.verificationStatus === 'string' &&
    typeof profile.profileStatus === 'string' &&
    typeof profile.intakeStatus === 'string' &&
    Array.isArray(profile.enabledCaseTypes)
  );
}

export function isPublishProfileResult(value: unknown): value is PublishProfileResult {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const result = value as Record<string, unknown>;
  return (
    result.profileStatus === 'published' &&
    typeof result.publishedAt === 'string' &&
    typeof result.verificationStatus === 'string' &&
    typeof result.verifiedBadge === 'boolean'
  );
}
export function isVerificationSubmissionResult(
  value: unknown,
): value is VerificationSubmissionResult {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const result = value as Record<string, unknown>;
  return result.verificationStatus === 'pending' && typeof result.submittedAt === 'string';
}