import { IMAGE_EXTENSIONS, normalizeAttachmentFormats } from '../common/attachment.config';

export interface CaseFieldShape {
  id: string;
  label: string;
  type: string;
  source?: string;
  required?: boolean;
  maxCount?: number;
  formats?: string[];
}

export interface StoredAttachmentRef {
  id: string;
  name: string;
  ext: string;
  size: number;
}

export interface StoredFormAnswer {
  fieldId?: string;
  label: string;
  value: string;
  files?: StoredAttachmentRef[];
}

export interface AttachmentFileView extends StoredAttachmentRef {
  isImage: boolean;
  url?: string;
  downloadUrl?: string;
  restricted?: boolean;
}

export function asCaseFields(raw: unknown): CaseFieldShape[] {
  return Array.isArray(raw) ? (raw as CaseFieldShape[]) : [];
}
