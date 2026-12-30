import type { AdminRole, AttachmentFormat, FieldSource, FieldType, LawyerStatus, LeadStatus } from '@/api/types';

type TagType = 'success' | 'warning' | 'danger' | 'info' | 'primary';

export function fmtTime(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

export const LAWYER_STATUS: Record<LawyerStatus, { name: string; type: TagType }> = {
  pending: { name: '待审核', type: 'warning' },
  approved: { name: '已通过', type: 'success' },
  disabled: { name: '已停用', type: 'info' },
};

export const LEAD_STATUS: Record<LeadStatus, { name: string; type: TagType }> = {
  submitted: { name: '待处理', type: 'danger' },
  processed: { name: '已处理', type: 'success' },
};

export const ROLES: Record<AdminRole, { name: string; desc: string }> = {
  superadmin: { name: '超级管理员', desc: '拥有全部权限，可管理账号、模型密钥与系统配置' },
  operator: { name: '运营人员', desc: '管理律师、客户、案件类型、智能体与线索，可查看模型（不可修改密钥）' },
  finance: { name: '财务人员', desc: '只读查看仪表盘与线索，客户电话脱敏展示' },
};

export const FIELD_TYPES: { key: FieldType; name: string; desc: string }[] = [
  { key: 'text', name: '单行文本', desc: '短文本输入框' },
  { key: 'area', name: '多行文本', desc: '大段文字描述' },
  { key: 'date', name: '日期', desc: '日期选择器' },
  { key: 'money', name: '金额', desc: '数字金额输入' },
  { key: 'single', name: '单选', desc: '从选项中选择一个' },
  { key: 'multi', name: '多选', desc: '从选项中选择多个' },
  { key: 'attachment', name: '附件', desc: '上传图片 / PDF / Word / Excel' },
];

export const ATTACHMENT_FORMATS: { key: AttachmentFormat; name: string; exts: string }[] = [
  { key: 'image', name: '图片', exts: 'jpg / png / webp / gif' },
  { key: 'pdf', name: 'PDF', exts: 'pdf' },
  { key: 'word', name: 'Word', exts: 'doc / docx' },
  { key: 'excel', name: 'Excel', exts: 'xls / xlsx' },
];

/** 后端限制：单个字段最多 9 个附件、单文件 10MB */
export const ATTACHMENT_MAX_COUNT = 9;
export const ATTACHMENT_MAX_SIZE_MB = 10;
export const attachmentFormatName = (k: AttachmentFormat) => ATTACHMENT_FORMATS.find((f) => f.key === k)?.name ?? k;

export function attachmentFormatsText(formats?: AttachmentFormat[]): string {
  return (formats?.length ? formats : ATTACHMENT_FORMATS.map((f) => f.key)).map(attachmentFormatName).join(' / ');
}

export function fmtFileSize(bytes?: number): string {
  if (!bytes || bytes < 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export const FIELD_SOURCES: { key: FieldSource; name: string; desc: string }[] = [
  { key: 'form', name: '表单填写', desc: '在表单页由用户直接填写' },
  { key: 'dialog', name: '对话追问', desc: '由 AI 在对话中追问获取' },
];

export const MODEL_VENDORS = ['OpenAI', 'DeepSeek', '智谱 GLM', '通义千问', '文心一言', 'Moonshot', '自定义'];

export const LEAD_CHANNELS = ['公众号', '朋友圈', '视频号', '小红书', '线下'];

export const fieldTypeName = (k: FieldType) => FIELD_TYPES.find((t) => t.key === k)?.name ?? k;
export const fieldSourceName = (k: FieldSource) => FIELD_SOURCES.find((t) => t.key === k)?.name ?? k;
