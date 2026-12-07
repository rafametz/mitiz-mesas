"use client";

import { useEffect } from "react";
import { MessageCircle } from "lucide-react";

// Ao chegar da finalização (?enviar=1), abre o WhatsApp uma única vez. Na
// mesma aba, porque abrir janela nova depois de uma espera é bloqueado pelo
// navegador. O botão fica para quando o cliente voltar ou nada abrir.
export function WhatsappButton({ url, orderToken }: { url: string; orderToken: string }) {
  useEffect(() => {
    if (!new URLSearchParams(window.location.search).has("enviar")) return;
    const key = `mitiz-enviado-${orderToken}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      return;
    }
    window.location.assign(url);
  }, [url, orderToken]);

  return (
    <a
      href={url}
      className="flex h-12 items-center justify-center gap-2 rounded-control bg-free-dark font-semibold text-surface hover:bg-free"
    >
      <MessageCircle className="h-5 w-5" /> Enviar no WhatsApp
    </a>
  );
}
