import type { Metadata } from "next";
import { MitizMark } from "@/components/brand/mitiz-mark";
import { ShareButton } from "./share-button";

const TITLE = "Cardápio · MITIZ Boutique de Carnes";
const DESCRIPTION = "Lanches, porções e bebidas da MITIZ Boutique de Carnes.";

export const metadata: Metadata = {
  title: TITLE,
  // É o que aparece na prévia do link no WhatsApp.
  openGraph: { title: TITLE, description: DESCRIPTION, locale: "pt_BR", type: "website" },
  description: DESCRIPTION,
  appleWebApp: { capable: false, title: "MITIZ" },
};

// Layout próprio do cliente: nenhum menu, link ou componente da equipe.
export default function CardapioLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-bg">
      <header className="bg-shell px-4 py-5">
        <div className="mx-auto flex max-w-4xl items-center gap-3">
          <MitizMark className="h-10 w-10 text-gold" />
          <div>
            <p className="font-brand text-2xl font-semibold leading-tight text-bg">MITIZ</p>
            <p className="text-sm text-gold-light">Boutique de Carnes</p>
          </div>
          <ShareButton />
        </div>
      </header>
      {children}
      <footer className="mx-auto max-w-4xl px-4 py-8 text-center text-xs text-muted">
        A venda de bebidas alcoólicas é proibida para menores de 18 anos.
      </footer>
    </div>
  );
}
