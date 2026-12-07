"use client";

import { useState, useTransition, type ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import { Button, buttonClassName } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { MAX_IMAGE_SIDE } from "@/domain/menu/product-image";
import { deleteProductImage, saveProductImage } from "../actions";

// Reduz a foto no próprio aparelho antes de enviar: foto de celular tem
// vários MB, e o cliente do cardápio costuma estar em rede móvel.
async function shrinkImage(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("canvas indisponível");
  // Fundo branco para PNG transparente não virar preto no JPEG.
  context.fillStyle = "white";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("falha ao converter"))),
      "image/jpeg",
      0.82,
    ),
  );
}

export function ImageForm({ productId, imageUrl }: { productId: string; imageUrl: string | null }) {
  const router = useRouter();
  const { showToast } = useToast();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    // Permite escolher o mesmo arquivo de novo depois de um erro.
    input.value = "";
    if (!file) return;

    setError(null);
    startTransition(async () => {
      try {
        const formData = new FormData();
        formData.set("image", await shrinkImage(file), "foto.jpg");
        const result = await saveProductImage(productId, { error: null }, formData);
        if (result.error) return setError(result.error);
        showToast("Foto salva.");
        router.refresh();
      } catch {
        setError("Não foi possível enviar esta foto. Confira a conexão ou tente outra imagem.");
      }
    });
  }

  function handleRemove() {
    setError(null);
    startTransition(async () => {
      try {
        await deleteProductImage(productId);
        showToast("Foto removida.");
        router.refresh();
      } catch {
        setError("Não foi possível remover a foto. Tente de novo.");
      }
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm font-medium text-ink">Foto</p>
      {imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={imageUrl}
          alt="Foto atual do produto"
          className="aspect-[4/3] w-full max-w-xs rounded-card object-cover"
        />
      ) : (
        <p className="text-sm text-muted">Este produto ainda não tem foto.</p>
      )}
      <div className="flex flex-wrap gap-2">
        <label
          className={buttonClassName({
            variant: "secondary",
            className: `cursor-pointer focus-within:ring-2 focus-within:ring-gold ${
              isPending ? "pointer-events-none opacity-50" : ""
            }`,
          })}
        >
          {isPending ? "Enviando..." : imageUrl ? "Trocar foto" : "Escolher foto"}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleChange}
            disabled={isPending}
            className="sr-only"
          />
        </label>
        {imageUrl && (
          <Button variant="outline" onClick={handleRemove} disabled={isPending}>
            Remover
          </Button>
        )}
      </div>
      {error && (
        <p role="alert" className="text-sm text-wine">
          {error}
        </p>
      )}
    </div>
  );
}
