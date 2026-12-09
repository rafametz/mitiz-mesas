import { expect, test, type Page } from "@playwright/test";

const email = process.env.E2E_TEST_USER_EMAIL;
const password = process.env.E2E_TEST_USER_PASSWORD;
// createOrder faz várias consultas sequenciais dentro da transação
// (idempotência, sessão, pessoas, produtos, modificadores, grupos,
// sequenceNumber, criação, recálculo de totais) — soma alguns segundos
// neste ambiente, então a folga aqui é maior que nos outros specs.
const NAV_TIMEOUT = 30000;

async function login(page: Page) {
  await page.goto("/login");
  await page.getByLabel("E-mail").fill(email!);
  await page.getByLabel("Senha", { exact: true }).fill(password!);
  await page.getByRole("button", { name: "Entrar" }).click();
  // Usuário de teste é Administrador — cai direto em /admin/mesas
  // (getPostLoginPath), não mais em "/".
  await expect(page).toHaveURL(/\/admin\/mesas/, { timeout: NAV_TIMEOUT });
}

const suffix = Date.now().toString(36);

test.describe("Módulo 4 — pedidos", () => {
  test.beforeEach(async ({ page }) => {
    test.skip(!email || !password, "Defina E2E_TEST_USER_EMAIL/E2E_TEST_USER_PASSWORD.");
    await login(page);
  });

  test("lança pedido com adicional, vê na comanda e cancela o item", async ({ page }) => {
    const sectorName = `Parrilla PED ${suffix}`;
    const categoryName = `Carnes PED ${suffix}`;
    const productName = `Bife PED ${suffix}`;
    const tableNumber = `PED-${suffix}`;

    // Cadastro (Módulo 2).
    await page.goto("/admin/setores");
    await page.getByLabel("Nome").fill(sectorName);
    await page.getByRole("button", { name: "Criar setor" }).click();
    // Escopado por <tr>: /admin/setores e /admin/categorias têm um
    // CardList escondido (md:hidden) com o mesmo texto desde a Fase 10 do
    // plano de modernização — getByText sem escopo bate nos dois.
    await expect(page.getByRole("listitem").filter({ hasText: sectorName })).toBeVisible({
      timeout: NAV_TIMEOUT,
    });

    await page.goto("/admin/categorias");
    await page.getByLabel("Nome").fill(categoryName);
    await page.getByRole("button", { name: "Criar categoria" }).click();
    await expect(page.getByRole("listitem").filter({ hasText: categoryName })).toBeVisible({
      timeout: NAV_TIMEOUT,
    });

    await page.goto("/admin/produtos");
    // exact: true — o formulário ampliado (ADR 0009) também tem "Nome do
    // fornecedor (opcional)", que combina com "Nome" por substring (fica
    // no DOM mesmo com a seção "Fornecedor" recolhida por padrão desde a
    // repaginação de 2026-11-05 — ver product-form-fields.tsx).
    await page.getByLabel("Nome", { exact: true }).fill(productName);
    await page.getByLabel("Preço de venda").fill("50.00");
    await page.getByLabel("Categoria").selectOption({ label: categoryName });
    await page.getByLabel("Setor de destino").selectOption({ label: sectorName });
    await page.getByRole("button", { name: "Criar produto" }).click();
    const productRow = page.locator("tr", { hasText: productName });
    await expect(productRow).toBeVisible({ timeout: NAV_TIMEOUT });
    await productRow.getByRole("link", { name: "Editar" }).click();
    await expect(page).toHaveURL(/\/admin\/produtos\/.+\/editar/, { timeout: NAV_TIMEOUT });

    await page.getByLabel("Nome do grupo").fill("Ponto");
    await page.getByRole("button", { name: "Criar grupo" }).click();
    await expect(page.getByLabel("Grupo")).toHaveValue("Ponto", { timeout: NAV_TIMEOUT });
    await page.getByLabel("Novo adicional").fill("Manteiga extra");
    await page.getByLabel("Valor (R$)").fill("3.00");
    await page.getByRole("button", { name: "Adicionar" }).click();
    await expect(page.getByLabel("Nome", { exact: true }).last()).toHaveValue("Manteiga extra", {
      timeout: NAV_TIMEOUT,
    });

    await page.goto("/admin/mesas");
    await page.getByLabel("Número ou nome").fill(tableNumber);
    await page.getByRole("button", { name: "Criar mesa" }).click();
    await expect(page.getByText(tableNumber)).toBeVisible({ timeout: NAV_TIMEOUT });

    // Abre a mesa (Módulo 3).
    await page.goto("/mesas");
    await page.getByRole("link", { name: new RegExp(tableNumber) }).click();
    await expect(page.getByRole("heading", { name: "Abrir mesa" })).toBeVisible({
      timeout: NAV_TIMEOUT,
    });
    await page.getByLabel("Quantidade de pessoas").fill("1");
    await page.getByRole("button", { name: "Abrir mesa" }).click();
    await expect(page.getByText("Aberto", { exact: false })).toBeVisible({ timeout: NAV_TIMEOUT });

    // Lança o pedido (Módulo 4) — Comanda e Pedidos vivem na mesma tela
    // desde a refatoração mobile-first; o FAB "Novo pedido" é o único toque
    // necessário até chegar no formulário.
    await page.getByRole("link", { name: "Novo pedido" }).click();
    await expect(page).toHaveURL(/\/pedidos\/novo$/, { timeout: NAV_TIMEOUT });

    const productSelect = page.getByLabel("Produto");
    const productOptionValue = await productSelect
      .locator("option", { hasText: productName })
      .getAttribute("value");
    await productSelect.selectOption(productOptionValue!);
    await page.getByLabel("Quantidade").fill("2");
    await page.getByText("Manteiga extra").click();
    await page.getByRole("button", { name: "Adicionar ao pedido" }).click();
    await expect(page.getByText("2x " + productName)).toBeVisible();

    await page.getByRole("button", { name: "Enviar pedido" }).click();
    await expect(page).toHaveURL(/\/mesas\/[^/]+$/, { timeout: NAV_TIMEOUT });
    await expect(page.getByText("2x " + productName)).toBeVisible({ timeout: NAV_TIMEOUT });
    await expect(page.getByText("Manteiga extra", { exact: false })).toBeVisible();

    // Subtotal já aparece direto na tela (real: (50 + 3) * 2 = 106,00), sem
    // navegar. Total/Saldo ficam no resumo financeiro expansível.
    await expect(page.getByTestId("resumo-subtotal")).toHaveText("R$ 106,00", {
      timeout: NAV_TIMEOUT,
    });
    await page.getByTestId("financeiro-toggle").click();
    await expect(page.getByTestId("resumo-total")).toHaveText("R$ 106,00");
    await expect(page.getByTestId("resumo-saldo")).toHaveText("R$ 106,00");

    // Cancela o item (usuário de teste é Admin — autoriza direto) — já na
    // mesma tela, sem navegar. Botão compacto abre um diálogo de
    // confirmação com o motivo dentro (não fica mais um campo sempre
    // aberto em cada item).
    await page.getByRole("button", { name: "Cancelar" }).click();
    // [open] — cada item cancelável tem seu próprio <dialog> no DOM (só um
    // fica aberto por vez); sem isso, o locator pode casar mais de um.
    const dialog = page.locator("dialog[open]");
    await expect(dialog).toBeVisible({ timeout: NAV_TIMEOUT });
    await dialog.getByLabel("Motivo").fill("Cliente desistiu do prato");
    await dialog.getByRole("button", { name: "Cancelar" }).click();
    await expect(page.getByText("Cancelado:", { exact: false })).toBeVisible({
      timeout: NAV_TIMEOUT,
    });

    // Subtotal volta a zero — ainda na mesma tela.
    await expect(page.getByTestId("resumo-subtotal")).toHaveText("R$ 0,00", {
      timeout: NAV_TIMEOUT,
    });
  });
});
