import { describe, expect, it } from "vitest";
import { moveItem, orderedIdsSchema } from "@/lib/reorder";

describe("moveItem", () => {
  it("move para baixo e para cima sem mutar o original", () => {
    const list = ["a", "b", "c", "d"];
    expect(moveItem(list, 0, 2)).toEqual(["b", "c", "a", "d"]);
    expect(moveItem(list, 3, 1)).toEqual(["a", "d", "b", "c"]);
    expect(list).toEqual(["a", "b", "c", "d"]);
  });

  it("ignora movimentos inválidos", () => {
    expect(moveItem(["a", "b"], 0, 0)).toEqual(["a", "b"]);
    expect(moveItem(["a", "b"], 0, 5)).toEqual(["a", "b"]);
    expect(moveItem(["a", "b"], -1, 1)).toEqual(["a", "b"]);
  });
});

describe("orderedIdsSchema", () => {
  it("rejeita lista vazia e ids repetidos", () => {
    expect(orderedIdsSchema.safeParse([]).success).toBe(false);
    expect(orderedIdsSchema.safeParse(["a", "a"]).success).toBe(false);
    expect(orderedIdsSchema.safeParse(["a", "b"]).success).toBe(true);
  });
});
