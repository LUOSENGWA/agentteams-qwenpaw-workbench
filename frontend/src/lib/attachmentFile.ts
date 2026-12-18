const IMAGE_NAME = /\.(png|jpe?g|gif|webp|bmp|avif|svg)$/i;

/** Use the same image classification for draft previews and outbound msgtype. */
export function isImageAttachment(file: File): boolean {
  return file.type.startsWith("image/") || IMAGE_NAME.test(file.name);
}
