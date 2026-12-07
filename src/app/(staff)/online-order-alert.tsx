"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui/toast";
import { REALTIME_EVENT } from "@/lib/realtime/channels";
import { createClient } from "@/lib/supabase/client";

// Dois toques curtos. O navegador só libera som depois que a pessoa já tocou
// na página; antes disso fica o aviso na tela e o contador no menu.
function beep() {
  try {
    const audio = new AudioContext();
    for (const start of [0, 0.25]) {
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      oscillator.frequency.value = 880;
      gain.gain.value = 0.2;
      oscillator.connect(gain).connect(audio.destination);
      oscillator.start(audio.currentTime + start);
      oscillator.stop(audio.currentTime + start + 0.15);
    }
    setTimeout(() => void audio.close(), 800);
  } catch {
    // Sem áudio neste aparelho.
  }
}

// Fica no layout da equipe: avisa o pedido novo em qualquer tela e atualiza o
// contador e a lista. É o único assinante deste canal.
export function OnlineOrderAlert({ channel }: { channel: string }) {
  const router = useRouter();
  const { showToast } = useToast();

  useEffect(() => {
    const supabase = createClient();
    let subscribedOnce = false;
    const subscription = supabase
      .channel(channel)
      .on("broadcast", { event: REALTIME_EVENT }, ({ payload }) => {
        if (payload?.type === "online_order.created") {
          showToast("Chegou um pedido online.", "info");
          beep();
        }
        router.refresh();
      })
      .subscribe((status) => {
        if (status !== "SUBSCRIBED") return;
        // Reconexão: busca o que chegou enquanto estava sem rede.
        if (subscribedOnce) router.refresh();
        subscribedOnce = true;
      });

    return () => {
      void supabase.removeChannel(subscription);
    };
  }, [channel, router, showToast]);

  return null;
}
