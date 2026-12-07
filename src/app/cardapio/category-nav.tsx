"use client";

import { useEffect, useRef, useState } from "react";
import { Menu, X } from "lucide-react";
import { IconButton } from "@/components/ui/icon-button";

type Section = { id: string; name: string };

export const sectionElementId = (id: string) => `categoria-${id}`;

// Altura da barra fixa (busca + categorias), usada para saber qual seção está
// sendo lida.
const STICKY_OFFSET = 150;

function useActiveSection(ids: string[]) {
  const [active, setActive] = useState(ids[0]);
  const key = ids.join(",");

  useEffect(() => {
    const sectionIds = key.split(",");
    function update() {
      const passed = sectionIds.filter((id) => {
        const element = document.getElementById(sectionElementId(id));
        return element && element.getBoundingClientRect().top <= STICKY_OFFSET;
      });
      // No fim da página, a última seção pode não alcançar o topo.
      const atBottom =
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2 &&
        window.scrollY > 0;
      setActive(atBottom ? sectionIds.at(-1) : (passed.at(-1) ?? sectionIds[0]));
    }
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [key]);

  return active;
}

// Barra de categorias que acompanha a leitura, com a lista completa a um
// toque (útil quando as categorias não cabem na tela do celular).
export function CategoryNav({ sections }: { sections: Section[] }) {
  const active = useActiveSection(sections.map((section) => section.id));
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const bar = useRef<HTMLElement>(null);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);

  // Rola só a barra (na horizontal) para o item atual ficar visível.
  useEffect(() => {
    const container = bar.current;
    const item = container?.querySelector<HTMLElement>('[aria-current="true"]');
    if (!container || !item) return;
    container.scrollTo({ left: item.offsetLeft - container.offsetLeft - 16, behavior: "smooth" });
  }, [active]);

  if (sections.length === 0) return null;

  function goTo(id: string) {
    setOpen(false);
    // Espera o diálogo fechar antes de rolar a página.
    requestAnimationFrame(() => document.getElementById(sectionElementId(id))?.scrollIntoView());
  }

  return (
    <div className="flex items-center gap-2">
      <IconButton
        label="Ver todas as categorias"
        icon={Menu}
        className="shrink-0 border border-line bg-surface"
        onClick={() => setOpen(true)}
      />
      <nav ref={bar} aria-label="Categorias" className="no-scrollbar flex gap-2 overflow-x-auto">
        {sections.map((section) => (
          <a
            key={section.id}
            href={`#${sectionElementId(section.id)}`}
            aria-current={section.id === active ? "true" : undefined}
            className={`flex h-11 shrink-0 items-center rounded-full border px-4 text-sm font-semibold ${
              section.id === active
                ? "border-wine bg-wine text-bg"
                : "border-line bg-surface text-ink hover:border-gold"
            }`}
          >
            {section.name}
          </a>
        ))}
      </nav>

      <dialog
        ref={dialog}
        aria-label="Categorias"
        onClose={() => setOpen(false)}
        onClick={(event) => {
          if (event.target === dialog.current) setOpen(false);
        }}
        className="m-0 mt-auto max-h-[80dvh] w-full max-w-none overflow-y-auto rounded-t-panel bg-surface p-0 shadow-panel backdrop:bg-ink/60 sm:m-auto sm:max-w-sm sm:rounded-panel"
      >
        <div className="flex items-center justify-between border-b border-line px-5 py-3">
          <h2 className="text-lg font-semibold text-ink">Categorias</h2>
          <IconButton label="Fechar" icon={X} onClick={() => setOpen(false)} />
        </div>
        <ul>
          {sections.map((section) => (
            <li key={section.id} className="border-b border-line last:border-b-0">
              <button
                type="button"
                onClick={() => goTo(section.id)}
                aria-current={section.id === active ? "true" : undefined}
                className={`min-h-14 w-full px-5 text-left font-semibold ${
                  section.id === active ? "bg-wine/10 text-wine" : "text-ink"
                }`}
              >
                {section.name}
              </button>
            </li>
          ))}
        </ul>
      </dialog>
    </div>
  );
}
