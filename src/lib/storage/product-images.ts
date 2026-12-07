import "server-only";
import { randomUUID } from "node:crypto";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { MAX_IMAGE_BYTES, type ImageType } from "@/domain/menu/product-image";

// Bucket de leitura pública (as fotos aparecem para qualquer visitante do
// cardápio). Escrita só por aqui, com a service role, depois do guard de
// administrador na Server Action.
const BUCKET = "cardapio";

export async function uploadProductImage(
  productId: string,
  bytes: Uint8Array,
  type: ImageType,
): Promise<string> {
  const storage = createServiceRoleClient().storage;
  // Nome novo a cada envio: o navegador do cliente nunca mostra foto antiga
  // guardada em cache.
  const objectPath = `produtos/${productId}/${randomUUID()}.${type.extension}`;
  const upload = () =>
    storage.from(BUCKET).upload(objectPath, bytes, {
      contentType: type.contentType,
      cacheControl: "31536000",
    });

  let { error } = await upload();
  if (error && /bucket not found/i.test(error.message)) {
    // Primeiro envio do projeto: cria o bucket. Se outro envio criou no meio
    // do caminho, o novo upload abaixo funciona do mesmo jeito.
    await storage.createBucket(BUCKET, {
      public: true,
      fileSizeLimit: MAX_IMAGE_BYTES,
      allowedMimeTypes: ["image/jpeg", "image/webp"],
    });
    ({ error } = await upload());
  }
  if (error) throw new Error(`Falha ao enviar a foto: ${error.message}`);

  return storage.from(BUCKET).getPublicUrl(objectPath).data.publicUrl;
}

// Limpeza da foto substituída ou removida. Falhar aqui só deixa um arquivo
// órfão, não pode desfazer a alteração já salva no produto.
export async function removeProductImage(imageUrl: string): Promise<void> {
  const marker = `/object/public/${BUCKET}/`;
  const index = imageUrl.indexOf(marker);
  if (index === -1) return;

  const objectPath = imageUrl.slice(index + marker.length);
  const { error } = await createServiceRoleClient().storage.from(BUCKET).remove([objectPath]);
  if (error) console.error(`[cardapio] falha ao apagar foto antiga: ${error.message}`);
}
