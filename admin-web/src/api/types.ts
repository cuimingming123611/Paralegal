export type AdminRole = 'superadmin' | 'operator' | 'finance';
export type AccountStatus = 'active' | 'disabled';
export type LawyerStatus = 'pending' | 'approved' | 'disabled';
export type LeadStatus = 'submitted' | 'processed';
export type FieldType = 'text' | 'area' | 'date' | 'money' | 'single' | 'multi' | 'attachment';
export type AttachmentFormat = 'image' | 'pdf' | 'word' | 'excel';
export type FieldSource = 'form' | 'dialog';
export type PromptKind = 'followup' | 'summary' | 'analysis' | 'advice';

export interface Account {
  id: string;
  username: string;
  nickname: string;
  role: AdminRole;
  phone: string;
  email: string;
  status: AccountStatus;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface CaseField {
  id: string;
  label: string;
  type: FieldType;
  source: FieldSource;
  required: boolean;
  placeholder: string;
  options: string[];
  /** 附件字段：允许上传数量，最少 1 */
  maxCount?: number;
  /** 附件字段：允许的格式分类 */
  formats?: AttachmentFormat[];
}

export interface CaseType {
  id: string;
  name: string;
  icon: string;
  color: string;
  desc: string;
  guide: string;
  enabled: boolean;
  sort: number;
  fields: CaseField[];
  followups: string[];
  leadCount?: number;
  formFieldCount?: number;
  dialogFieldCount?: number;
  followupCount?: number;
}

export interface LlmModel {
  id: string;
  vendor: string;
  modelName: string;
  baseUrl: string;
  apiKeyMask: string;
  enabled: boolean;
  thinking: boolean;
  temperature: number;
  maxTokens: number;
  usage: string;
  agentCount?: number;
}

export interface SceneModel {
  id: string;
  vendor: string;
  modelName: string;
  enabled: boolean;
}

export interface AgentListItem {
  caseTypeId: string;
  caseName: string;
  color: string;
  enabled: boolean;
  promptCount: number;
  models: Record<PromptKind, SceneModel | null>;
  updatedAt: string | null;
}

export interface AgentDetail {
  caseTypeId: string;
  caseName: string;
  models: Record<PromptKind, string | null>;
  prompts: Record<PromptKind, string>;
}

export interface Lawyer {
  id: string;
  name: string;
  phone: string;
  firm: string;
  city: string;
  years: string;
  field: string;
  intro: string;
  photoUrl: string;
  accept: string[];
  verified: boolean;
  status: LawyerStatus;
  caseCount: number;
  consultCount: number;
  createdAt: string;
  leadCount?: number;
}

export interface ClientUser {
  id: string;
  name: string;
  phone: string;
  leadCount: number;
  createdAt: string;
}

export interface LeadSummary {
  one_line?: string;
  timeline?: string[];
  dispute?: string;
  demand?: string;
  evidence?: string[] | string;
  missing?: string;
  follow_questions?: string[];
  conclusion?: string;
  advice?: string;
}

export interface LeadListItem {
  id: string;
  leadNo: string;
  name: string;
  phone: string;
  caseTypeId: string | null;
  caseName: string;
  channel: string;
  source: 'miniprogram' | 'manual';
  status: LeadStatus;
  unread: boolean;
  oneLine: string;
  lawyer: { id: string; name: string } | null;
  submittedAt: string;
}

export interface LeadAttachmentFile {
  id: string;
  name: string;
  ext: string;
  size: number;
  isImage: boolean;
  url?: string;
  downloadUrl?: string;
  restricted?: boolean;
}

export interface LeadFormAnswer {
  fieldId?: string;
  label: string;
  value: string;
  files?: LeadAttachmentFile[];
}

export interface LeadDetail extends Omit<LeadListItem, 'oneLine' | 'lawyer'> {
  description: string;
  summary: LeadSummary | null;
  formAnswers: LeadFormAnswer[];
  followupQA: { question: string; answer: string }[];
  transcript: { role: 'user' | 'assistant'; text: string }[];
  processedAt: string | null;
  lawyer: { id: string; name: string; firm: string; phone: string } | null;
}

export interface Paged<T, C> {
  items: T[];
  total: number;
  counts: C;
}

export interface DashboardData {
  stats: {
    lawyerTotal: number;
    lawyerPending: number;
    leadTotal: number;
    leadSubmitted: number;
    caseTotal: number;
    caseEnabled: number;
    modelEnabled: number;
  };
  recentLawyers: { id: string; name: string; firm: string; status: LawyerStatus; createdAt: string }[];
  recentLeads: { id: string; name: string; phone: string; caseName: string; status: LeadStatus; unread: boolean; submittedAt: string }[];
}
