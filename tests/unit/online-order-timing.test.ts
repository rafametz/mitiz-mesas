import { describe, expect, it } from "vitest";
import {
  formatDuration,
  formatStopwatch,
  isOnlineOrderLate,
  stageDurations,
  totalElapsedMs,
} from "@/domain/menu/online-order-timing";

const MIN = 60_000;
const at = (minutes: number) => new Date(Date.UTC(2026, 11, 9, 12, 0, 0) + minutes * MIN);

describe("isOnlineOrderLate", () => {
  it("só marca atraso a partir de 40 min", () => {
    const base = { status: "ACCEPTED", fulfillment: "DELIVERY" } as const;
    expect(isOnlineOrderLate({ ...base, elapsedMs: 39 * MIN + 59_000 })).toBe(false);
    expect(isOnlineOrderLate({ ...base, elapsedMs: 40 * MIN })).toBe(true);
  });

  it("entrega: vale até sair para entrega, depois não marca mais", () => {
    const elapsedMs = 55 * MIN;
    for (const status of ["RECEIVED", "ACCEPTED", "IN_PREPARATION", "READY"] as const) {
      expect(isOnlineOrderLate({ status, fulfillment: "DELIVERY", elapsedMs })).toBe(true);
    }
    for (const status of ["OUT_FOR_DELIVERY", "COMPLETED", "REJECTED"] as const) {
      expect(isOnlineOrderLate({ status, fulfillment: "DELIVERY", elapsedMs })).toBe(false);
    }
  });

  it("retirada: vale até ficar pronto", () => {
    const elapsedMs = 55 * MIN;
    expect(isOnlineOrderLate({ status: "IN_PREPARATION", fulfillment: "PICKUP", elapsedMs })).toBe(
      true,
    );
    expect(isOnlineOrderLate({ status: "READY", fulfillment: "PICKUP", elapsedMs })).toBe(false);
  });
});

describe("formatStopwatch / formatDuration", () => {
  it("formata mm:ss e h:mm:ss", () => {
    expect(formatStopwatch(0)).toBe("00:00");
    expect(formatStopwatch(7 * MIN + 5000)).toBe("07:05");
    expect(formatStopwatch(62 * MIN + 9000)).toBe("1:02:09");
    expect(formatStopwatch(-5)).toBe("00:00");
  });

  it("formata duração curta", () => {
    expect(formatDuration(20_000)).toBe("menos de 1 min");
    expect(formatDuration(18 * MIN)).toBe("18 min");
    expect(formatDuration(65 * MIN)).toBe("1h05");
  });
});

describe("stageDurations / totalElapsedMs", () => {
  const events = [
    { status: "RECEIVED", changedAt: at(0) },
    { status: "ACCEPTED", changedAt: at(3) },
    { status: "READY", changedAt: at(21) },
    { status: "OUT_FOR_DELIVERY", changedAt: at(25) },
    { status: "COMPLETED", changedAt: at(41) },
  ] as const;

  it("calcula o tempo em cada status de um pedido encerrado", () => {
    const stages = stageDurations(at(0), [...events], at(100));
    expect(stages.map((s) => [s.status, s.ms / MIN])).toEqual([
      ["RECEIVED", 3],
      ["ACCEPTED", 18],
      ["READY", 4],
      ["OUT_FOR_DELIVERY", 16],
    ]);
    expect(totalElapsedMs(at(0), "COMPLETED", [...events], at(100))).toBe(41 * MIN);
  });

  it("pedido aberto conta o status atual até agora", () => {
    const open = events.slice(0, 2);
    const stages = stageDurations(at(0), [...open], at(10));
    expect(stages.map((s) => [s.status, s.ms / MIN])).toEqual([
      ["RECEIVED", 3],
      ["ACCEPTED", 7],
    ]);
    expect(totalElapsedMs(at(0), "ACCEPTED", [...open], at(10))).toBe(10 * MIN);
  });

  it("recusa encerra sem criar etapa extra", () => {
    const rejected = [
      { status: "RECEIVED", changedAt: at(0) },
      { status: "REJECTED", changedAt: at(6) },
    ] as const;
    expect(stageDurations(at(0), [...rejected], at(50))).toHaveLength(1);
    expect(totalElapsedMs(at(0), "REJECTED", [...rejected], at(50))).toBe(6 * MIN);
  });
});
