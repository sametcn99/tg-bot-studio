const visualExtension = /\.(avif|bmp|gif|heic|heif|jpe?g|png|webp|mp4|mov|webm)$/i;
const visualMime = /^(image\/(avif|bmp|gif|heic|heif|jpe?g|png|webp)|video\/.+)$/i;

export function isDocumentAttachment(mime: string, fileName: string): boolean {
  return fileName.includes('.')
    ? !visualExtension.test(fileName)
    : Boolean(mime) && !visualMime.test(mime);
}

export function isDocumentUrl(value: string): boolean {
  return /^https?:\/\/[^/?#]+\/[^?#]*\.(pdf|zip)([?#]|$)/i.test(value);
}
