export type UserRole = 'client' | 'lawyer' | 'admin';

export interface SessionIdentity {
  userId: string;
  role: UserRole;
  lawyerId: string | null;
}

export type ApiErrorCode =
  | 'UNAUTHENTICATED'
  | 'CONFIGURATION_ERROR'
  | 'INTERNAL_ERROR'
  | 'INVALID_RESPONSE';

export type ApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: ApiErrorCode; message: string } };

export function isSessionIdentity(value: unknown): value is SessionIdentity {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const candidate = value as Record<string, unknown>;
  const validRole =
    candidate.role === 'client' ||
    candidate.role === 'lawyer' ||
    candidate.role === 'admin';

  return (
    typeof candidate.userId === 'string' &&
    candidate.userId.length > 0 &&
    validRole &&
    (candidate.lawyerId === null || typeof candidate.lawyerId === 'string')
  );
}