"use client";

import { Share2 } from "lucide-react";
import { useToast } from "@/components/ui/toast";

export function ShareButton() {
  const { showToast } = useToast();

  async function share() {
    // Sempre o endereço do cardápio, nunca o da página atual: a de um pedido
    // é pessoal.
    const url = `${window.location.origin}/cardapio`;
    try {
      if (navigator.share) {
        await navigator.share({ title: "Cardápio MITIZ", url });
      } else {
        await navigator.clipboard.writeText(url);
        showToast("Link copiado.");
      }
    } catch {
      // Cliente fechou a janela de compartilhar.
    }
  }

  return (
    <button
      type="button"
      onClick={share}
      aria-label="Compartilhar cardápio"
      title="Compartilhar cardápio"
      className="ml-auto flex h-11 w-11 items-center justify-center rounded-full text-bg hover:bg-bg/10"
    >
      <Share2 className="h-5 w-5" />
    </button>
  );
}
