// Padroniza nomes de produto escritos todo em caixa alta ("PICANHA DO CHEF"
// vira "Picanha do Chef"). Nomes que já têm minúscula são mantidos. Só muda a
// formatação: a descrição do nome fica igual. Regras em
// src/domain/product/normalize-name.ts.
//
// Uso:
//   npm run normalize:product-names                      # só mostra o que mudaria
//   npm run normalize:product-names -- --apply           # grava (e salva backup)
//   npm run normalize:product-names -- --restore <arquivo>  # desfaz a partir do backup
//
// Pedidos já feitos guardam o nome da época (productNameAtOrder) e não são
// alterados. Só o cadastro do produto muda.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { PrismaClient } from "@prisma/client";
import { normalizeProductName } from "../src/domain/product/normalize-name";

const prisma = new PrismaClient();
const BACKUP_DIR = join(__dirname, "backups");

type Change = { id: string; from: string; to: string };

async function restore(file: string) {
  const changes = JSON.parse(readFileSync(file, "utf8")) as Change[];
  await prisma.$transaction(
    changes.map((change) =>
      prisma.product.updateMany({ where: { id: change.id }, data: { name: change.from } }),
    ),
  );
  console.log(`Restaurados ${changes.length} nomes a partir de ${file}.`);
}

async function main() {
  const restoreIndex = process.argv.indexOf("--restore");
  if (restoreIndex !== -1) {
    const file = process.argv[restoreIndex + 1];
    if (!file) throw new Error("Informe o arquivo de backup: --restore <arquivo>");
    return restore(file);
  }
  const apply = process.argv.includes("--apply");

  const restaurant = await prisma.restaurant.findFirst();
  if (!restaurant) throw new Error("Nenhum Restaurant encontrado.");

  const products = await prisma.product.findMany({
    where: { restaurantId: restaurant.id },
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });

  const changes: Change[] = products
    .map((product) => ({
      id: product.id,
      from: product.name,
      to: normalizeProductName(product.name),
    }))
    .filter((change) => change.from !== change.to);

  // Aviso (não bloqueia): o novo nome já existe em OUTRO produto.
  const idsByName = new Map<string, string[]>();
  for (const product of products) {
    const key = product.name.toLowerCase();
    idsByName.set(key, [...(idsByName.get(key) ?? []), product.id]);
  }
  const collisions = changes.filter((change) =>
    (idsByName.get(change.to.toLowerCase()) ?? []).some((id) => id !== change.id),
  );

  for (const change of changes) console.log(`${change.from}\n   -> ${change.to}`);
  console.log(
    `\n${products.length} produtos, ${changes.length} a padronizar, ${products.length - changes.length} mantidos.`,
  );
  if (collisions.length > 0) {
    console.log(`\nAtenção: ${collisions.length} novo(s) nome(s) igual(is) ao de outro produto:`);
    for (const change of collisions) console.log(`  ${change.to}`);
  }

  if (!apply) {
    console.log("\nSimulação: nada foi alterado. Use --apply para gravar.");
    return;
  }
  if (changes.length === 0) return;

  // O backup vem antes da gravação: se algo der errado, --restore desfaz.
  mkdirSync(BACKUP_DIR, { recursive: true });
  const file = join(
    BACKUP_DIR,
    `product-names-${new Date().toISOString().replace(/[:.]/g, "-")}.json`,
  );
  writeFileSync(file, JSON.stringify(changes, null, 2), "utf8");

  await prisma.$transaction(
    changes.map((change) =>
      prisma.product.updateMany({
        where: { id: change.id, name: change.from },
        data: { name: change.to },
      }),
    ),
  );
  console.log(`\nGravados ${changes.length} nomes. Backup: ${file}`);
  console.log(`Para desfazer: npm run normalize:product-names -- --restore "${file}"`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
