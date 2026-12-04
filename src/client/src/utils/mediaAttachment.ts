const extensions = {
  pdf: 'pdf',
  document: 'doc docx docm odt rtf txt md log pages',
  spreadsheet: 'xls xlsx xlsm xlsb ods csv tsv numbers',
  presentation: 'ppt pptx pptm odp key',
  archive: 'zip rar 7z tar gz bz2 xz zst tgz',
  image: 'avif bmp gif heic heif ico jpeg jpg png svg webp',
  video: 'avi m4v mkv mov mp4 mpeg ogv webm',
  audio: 'aac flac m4a mp3 oga ogg opus wav',
  code: 'c cpp css go html java js json jsx php py rb rs sh sql toml ts tsx xml yaml yml',
} as const;

type FileKind = keyof typeof extensions | 'link' | 'file';
const kindByExtension = new Map(
  (Object.keys(extensions) as Array<keyof typeof extensions>).flatMap((kind) =>
    extensions[kind].split(' ').map((extension) => [extension, kind] as const),
  ),
);
const extensionByMime = new Map([
  ['application/pdf', 'pdf'],
  ['application/zip', 'zip'],
  ['application/msword', 'doc'],
  ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'docx'],
  ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'xlsx'],
  ['application/vnd.openxmlformats-officedocument.presentationml.presentation', 'pptx'],
  ['image/svg+xml', 'svg'],
  ['video/quicktime', 'mov'],
  ['audio/mpeg', 'mp3'],
]);

export interface Attachment {
  fileName?: string | null;
  mime?: string | null;
  src?: string | null;
  size?: number | null;
}

function nameFromUrl(src: string): string {
  if (!/^https?:\/\//i.test(src)) return '';
  const path = src.split(/[?#]/, 1)[0].replace(/^https?:\/\/[^/]+/i, '');
  const name = path.split('/').pop() ?? '';
  try {
    return decodeURIComponent(name);
  } catch {
    return name;
  }
}

export function describeAttachment({ fileName, mime, src }: Attachment) {
  const name = fileName || nameFromUrl(src ?? '');
  const mediaType = (mime || src?.match(/^data:([^;,]+)/)?.[1] || '').toLowerCase();
  const suffix = name.match(/^[\s\S]+\.([a-z\d]{1,10})$/i)?.[1].toLowerCase();
  const [family, subtype] = mediaType.split('/');
  const mediaKind =
    family === 'image' || family === 'video' || family === 'audio' ? family : undefined;
  const extension = suffix || extensionByMime.get(mediaType) || (mediaKind && subtype) || '';
  const isLink = Boolean(src && /^https?:\/\//i.test(src));
  const inferredKind: FileKind = isLink && !extension ? 'link' : 'file';
  const kind =
    kindByExtension.get(extension) ?? (suffix ? inferredKind : (mediaKind ?? inferredKind));
  const canUseSource = Boolean(src && /^(https?:\/\/|\/api\/|data:(?:image|video)\/)/i.test(src));
  return { name, extension, kind, canUseSource };
}

export function attachmentSize(src: string | null | undefined): number | undefined {
  if (!src?.startsWith('data:')) return undefined;
  const separator = src.indexOf(',');
  if (separator === -1 || !src.slice(0, separator).endsWith(';base64')) return undefined;
  const padding = src.endsWith('==') ? 2 : src.endsWith('=') ? 1 : 0;
  return Math.floor(((src.length - separator - 1) * 3) / 4) - padding;
}

export function formatFileSize(bytes: number, locale?: string): string {
  const unit = bytes >= 1024 ** 2 ? 'megabyte' : bytes >= 1024 ? 'kilobyte' : 'byte';
  const divisor = unit === 'megabyte' ? 1024 ** 2 : unit === 'kilobyte' ? 1024 : 1;
  return new Intl.NumberFormat(locale, { style: 'unit', unit, maximumFractionDigits: 1 }).format(
    bytes / divisor,
  );
}
