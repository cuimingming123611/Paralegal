export const ATTACHMENT_FORMATS = ['image', 'pdf', 'word', 'excel'] as const;
export type AttachmentFormat = (typeof ATTACHMENT_FORMATS)[number];

/** 格式分类 → 允许的扩展名（全部小写，不带点） */
export const ATTACHMENT_FORMAT_EXTENSIONS: Record<AttachmentFormat, string[]> = {
  image: ['jpg', 'jpeg', 'png', 'webp', 'gif'],
  pdf: ['pdf'],
  word: ['doc', 'docx'],
  excel: ['xls', 'xlsx'],
};

export const ATTACHMENT_FORMAT_NAMES: Record<AttachmentFormat, string> = {
  image: '图片',
  pdf: 'PDF',
  word: 'Word',
  excel: 'Excel',
};

export const MAX_ATTACHMENT_COUNT = 9;
export const MAX_ATTACHMENT_SIZE = 10 * 1024 * 1024;
export const DEFAULT_ATTACHMENT_FORMATS: AttachmentFormat[] = [...ATTACHMENT_FORMATS];
export const IMAGE_EXTENSIONS = new Set(ATTACHMENT_FORMAT_EXTENSIONS.image);

/** 下载代理按扩展名固定返回类型，避免把上传内容当 HTML/脚本渲染 */
export const MIME_BY_EXT: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};

export function normalizeAttachmentFormats(raw: unknown): AttachmentFormat[] {
  const list = Array.isArray(raw) ? raw : [];
  const unique: AttachmentFormat[] = [];
  for (const item of list) {
    if ((ATTACHMENT_FORMATS as readonly string[]).includes(String(item))) {
      const format = String(item) as AttachmentFormat;
      if (!unique.includes(format)) unique.push(format);
    }
  }
  return unique.length ? unique : [...DEFAULT_ATTACHMENT_FORMATS];
}

export function allowedExtensions(formats?: unknown): string[] {
  const exts = new Set<string>();
  for (const format of normalizeAttachmentFormats(formats)) {
    for (const ext of ATTACHMENT_FORMAT_EXTENSIONS[format]) exts.add(ext);
  }
  return [...exts];
}

export function describeFormats(formats?: unknown): string {
  return normalizeAttachmentFormats(formats)
    .map((f) => ATTACHMENT_FORMAT_NAMES[f])
    .join(' / ');
}

export function extOfName(name: string): string {
  const base = String(name || '')
    .split(/[\\/]/)
    .pop()!
    .split('?')[0];
  const dot = base.lastIndexOf('.');
  return dot >= 0 ? base.slice(dot + 1).toLowerCase() : '';
}

/** 只保留文件名本身，去掉路径、控制字符和超长部分 */
export function cleanFileName(raw: string, fallbackExt: string): string {
  const base = String(raw || '')
    .split(/[\\/]/)
    .pop()!
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .trim();
  const ext = extOfName(base) || fallbackExt;
  const stem = base.slice(0, base.length - (ext.length + 1)).replace(/[<>:"|?*]/g, '_').trim() || '附件';
  return `${stem.slice(0, 80)}.${ext}`;
}
