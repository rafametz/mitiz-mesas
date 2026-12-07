"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChefHat,
  CircleUserRound,
  Drumstick,
  History,
  Printer,
  Settings2,
  Smartphone,
  UtensilsCrossed,
} from "lucide-react";

const ITEMS = [
  { href: "/mesas", label: "Atendimento", icon: UtensilsCrossed, show: "tables" as const },
  { href: "/pedidos-online", label: "Online", icon: Smartphone, show: "online" as const },
  { href: "/reservas-assados", label: "Reservas", icon: Drumstick, show: "roasts" as const },
  { href: "/producao", label: "Produção", icon: ChefHat, show: "production" as const },
  { href: "/impressao", label: "Impressão", icon: Printer, show: "print" as const },
  { href: "/historico", label: "Histórico", icon: History, show: "history" as const },
  { href: "/admin", label: "Admin", icon: Settings2, show: "admin" as const },
  { href: "/", label: "Conta", icon: CircleUserRound, show: "always" as const },
];

// Barra de navegação fixa, ícone + rótulo — CLAUDE.md seção 11: área de
// toque adequada, uma mão, sem depender de hover.
//
// Rolagem horizontal (pedido do usuário 2026-09-30): com mais itens
// entrando com o tempo (Reservas, mais os condicionais por permissão),
// dividir a barra em partes iguais (`flex-1`) ia espremendo cada ícone
// e cortando o rótulo em telas de celular estreitas. Cada item agora tem
// uma largura mínima confortável (`shrink-0`); quando os itens visíveis
// não cabem na largura da tela, a barra rola de lado (arrastar/gesto) em
// vez de comprimir. Sempre começa no início ao abrir o app — não há
// nenhum scroll automático pro item ativo, é só o comportamento nativo
// do navegador (o elemento nasce com scrollLeft = 0).
//
// `justify-[safe_center]` (não `justify-center` puro) de propósito: com
// overflow + `justify-center` simples, o navegador centraliza o
// CONTEÚDO INTEIRO (inclusive a parte que não cabe), deixando metade do
// overflow "escondida" antes do scrollLeft = 0 — o primeiro item
// (Mesas) nascia cortado à esquerda mesmo com a barra no início,
// contrariando exatamente o pedido do usuário. `safe center` centraliza
// só quando cabe tudo; quando não cabe, se comporta como alinhado ao
// início (mesmo racional do `align-items: safe center`), sem cortar
// nada.
export function BottomNav({
  isAdmin,
  canViewTables,
  canProduction,
  canPrintJobs,
  canViewHistory,
  canViewRoasts,
  canHandleOnline,
  waitingOnline,
}: {
  isAdmin: boolean;
  canViewTables: boolean;
  canProduction: boolean;
  canPrintJobs: boolean;
  canViewHistory: boolean;
  canViewRoasts: boolean;
  canHandleOnline: boolean;
  waitingOnline: number;
}) {
  const pathname = usePathname();
  const items = ITEMS.filter((item) => {
    if (item.show === "tables") return canViewTables;
    if (item.show === "admin") return isAdmin;
    if (item.show === "production") return canProduction;
    if (item.show === "print") return canPrintJobs;
    if (item.show === "history") return canViewHistory;
    if (item.show === "roasts") return canViewRoasts;
    if (item.show === "online") return canHandleOnline;
    return true;
  });

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-shell"
      aria-label="Navegação principal"
    >
      <div className="no-scrollbar justify-[safe_center] mx-auto flex max-w-3xl overflow-x-auto">
        {items.map((item) => {
          // "Atendimento" também fica ativo em /retiradas e /pdv — são
          // abas irmãs da mesma seção (AtendimentoTabs), módulo Retiradas
          // 2026-08-14 / Módulo 17 (PDV) 2026-10-20. Rótulo "Atendimento"
          // (não "Mesas", como era antes) de propósito: evita o item
          // parecer aceso na aba errada quando a aba ativa lá em cima é
          // "PDV"/"Retiradas", não "Mesas" (Fase 8 do plano de
          // modernização, 2026-11-04).
          const isActive =
            item.href === "/"
              ? pathname === "/"
              : pathname.startsWith(item.href) ||
                (item.href === "/mesas" &&
                  (pathname.startsWith("/retiradas") || pathname.startsWith("/pdv")));
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex min-w-[76px] shrink-0 flex-col items-center gap-1 py-3 text-xs font-medium transition-colors ${
                isActive ? "text-gold" : "text-bg/60 hover:text-bg"
              }`}
              aria-current={isActive ? "page" : undefined}
            >
              <span className="relative">
                <Icon className="h-6 w-6" strokeWidth={isActive ? 2.25 : 1.75} />
                {item.show === "online" && waitingOnline > 0 && (
                  <span className="tabular absolute -right-3 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-wine px-1 text-xs font-bold text-bg">
                    {waitingOnline}
                    <span className="sr-only"> aguardando aceite</span>
                  </span>
                )}
              </span>
              {item.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
