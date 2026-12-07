// Foto de produto do cardápio online. A validação olha os primeiros bytes do
// arquivo, nunca o nome ou o tipo declarado pelo navegador.

// Abaixo do limite padrão de corpo de Server Action do Next (1 MB).
export const MAX_IMAGE_BYTES = 900 * 1024;
export const MAX_IMAGE_SIDE = 1000;

export type ImageType = { extension: "jpg" | "webp"; contentType: "image/jpeg" | "image/webp" };

export function detectImageType(bytes: Uint8Array): ImageType | null {
  const startsWith = (offset: number, signature: number[]) =>
    signature.every((byte, index) => bytes[offset + index] === byte);

  if (startsWith(0, [0xff, 0xd8, 0xff])) return { extension: "jpg", contentType: "image/jpeg" };
  // "RIFF" ???? "WEBP"
  if (startsWith(0, [0x52, 0x49, 0x46, 0x46]) && startsWith(8, [0x57, 0x45, 0x42, 0x50])) {
    return { extension: "webp", contentType: "image/webp" };
  }
  return null;
}
