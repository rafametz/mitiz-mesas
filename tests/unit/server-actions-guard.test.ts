import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// Com uma rota pública no app, uma Server Action sem guard poderia ser
// chamada por qualquer visitante: o middleware protege caminhos, não ações.
// Este teste falha se uma ação nova nascer sem verificação de usuário.
const APP_DIR = path.resolve(__dirname, "../../src/app");
const GUARD = /await (requirePermission|requireAnyPermission|requireUser)\b/;
// Ações que precisam funcionar sem sessão.
const WITHOUT_SESSION = new Set([
  "login/actions.ts:signIn",
  "login/actions.ts:signOut",
  // Envio do pedido pelo cliente do cardápio online, que não tem conta.
  "cardapio/finalizar/actions.ts:sendOnlineOrder",
]);

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(full);
    return /\.tsx?$/.test(entry.name) ? [full] : [];
  });
}

describe("Server Actions", () => {
  const files = sourceFiles(APP_DIR).filter((file) =>
    /^"use server";/.test(readFileSync(file, "utf8")),
  );

  it("encontra os arquivos de ações", () => {
    expect(files.length).toBeGreaterThan(10);
  });

  it("todas verificam o usuário antes de agir", () => {
    const unguarded = files.flatMap((file) => {
      const relative = path.relative(APP_DIR, file).replaceAll("\\", "/");
      return readFileSync(file, "utf8")
        .split(/^export async function /m)
        .slice(1)
        .filter((body) => !GUARD.test(body))
        .map((body) => `${relative}:${body.slice(0, body.indexOf("("))}`)
        .filter((name) => !WITHOUT_SESSION.has(name));
    });

    expect(unguarded).toEqual([]);
  });
});
