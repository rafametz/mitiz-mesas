"use client";

import { useEffect, useState } from "react";
import type { OnlineFulfillment, OnlineOrderStatus } from "@prisma/client";
import { AlertTriangle, Timer } from "lucide-react";
import {
  formatStopwatch,
  isOnlineOrderLate,
  ONLINE_ORDER_LATE_AFTER_MINUTES,
} from "@/domain/menu/online-order-timing";

// Contador de quanto tempo o pedido está aberto, desde a hora em que chegou.
// Passou de 40 min sem sair para entrega (ou ficar pronto, na retirada),
// vira vermelho com a palavra "Atrasado": cor nunca é o único sinal.
//
// Começa no `serverNow` que veio da página (mesmo valor no servidor e na
// hidratação, sem mismatch) e depois corrige pela diferença entre o relógio
// do servidor e o do aparelho, para o contador não errar se o celular estiver
// com a hora desajustada.
export function OrderTimer({
  createdAt,
  serverNow,
  status,
  fulfillment,
}: {
  createdAt: string;
  serverNow: string;
  status: OnlineOrderStatus;
  fulfillment: OnlineFulfillment;
}) {
  const [now, setNow] = useState(() => new Date(serverNow).getTime());

  useEffect(() => {
    const offset = new Date(serverNow).getTime() - Date.now();
    const tick = () => setNow(Date.now() + offset);
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [serverNow]);

  const elapsedMs = Math.max(0, now - new Date(createdAt).getTime());
  const late = isOnlineOrderLate({ status, fulfillment, elapsedMs });
  const Icon = late ? AlertTriangle : Timer;

  return (
    <div
      className={`flex items-center gap-2 rounded-control-sm px-3 py-2 text-sm font-semibold ${
        late ? "bg-wine text-bg" : "bg-ink/5 text-ink"
      }`}
      role={late ? "alert" : undefined}
    >
      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span className="tabular text-base">
        <span className="sr-only">Tempo desde o pedido: </span>
        {formatStopwatch(elapsedMs)}
      </span>
      {late && <span>Atrasado · mais de {ONLINE_ORDER_LATE_AFTER_MINUTES} min</span>}
    </div>
  );
}
