export interface NormalizedLawyerProfileInput {
  displayName: string;
  firmName: string;
  city: string;
  practiceAreas: string[];
  bio: string;
  contactPhone: string | null;
  enabledCaseTypes: string[];
}

export interface PublishEligibilityResult extends NormalizedLawyerProfileInput {
  canPublish: boolean;
  missingFields: string[];
  enabledCaseTypeCount: number;
  reasons: string[];
  verificationRequired: false;
}

export interface NormalizedVerificationInput {
  lawyerLicenseNo: string;
}

export function normalizeVerificationInput(input: unknown): NormalizedVerificationInput;
export function normalizeProfileInput(input: unknown): NormalizedLawyerProfileInput;
export function getPublishEligibility(input: unknown): PublishEligibilityResult;