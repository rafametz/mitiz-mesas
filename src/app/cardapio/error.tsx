"use client";

import { Button } from "@/components/ui/button";

// Mensagem para o cliente: nunca expõe detalhe técnico do erro.
export default function CardapioError({ reset }: { reset: () => void }) {
  return (
    <main className="mx-auto flex max-w-4xl flex-col items-center gap-3 px-4 py-12 text-center">
      <h1 className="text-xl font-semibold text-ink">Não conseguimos abrir o cardápio</h1>
      <p className="text-sm text-muted">Confira sua internet e tente de novo.</p>
      <Button onClick={reset}>Tentar de novo</Button>
    </main>
  );
}
