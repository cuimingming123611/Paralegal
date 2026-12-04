export interface CaseTemplateField { id: string; label: string; type: 'textarea'; required: boolean; }
export interface CaseTemplate { caseType: string; name: string; description: string; templateId: string; version: number; fields: CaseTemplateField[]; }
export interface IntakeDraft { draftId: string; caseType: string; templateId: string; fields: CaseTemplateField[]; }
export interface LeadSummary { leadId: string; status: 'new' | 'following' | 'closed'; caseType: string; }
export interface LawyerLead { leadId: string; clientName: string; contactPhone: string; caseType: string; status: 'new' | 'following' | 'closed'; summary: Record<string, string>; createdAt: string; }
export type IntakeApiResult<T> = { ok: true; data: T } | { ok: false; error: { code: string; message: string; requestId: string } };
export function decodeRouteParam(value?: string): string {
  const input = value || '';
  try { return decodeURIComponent(input); } catch { return input; }
}
export function missingRequiredFieldLabels(
  fields: CaseTemplateField[],
  answers: Record<string, string>,
): string[] {
  return fields
    .filter((field) => field.required && !(answers[field.id] || '').trim())
    .map((field) => field.label);
}
