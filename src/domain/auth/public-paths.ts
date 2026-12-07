// Rotas acessíveis sem login. Comparação por segmento, nunca por prefixo
// solto: "/cardapio-interno" não pode herdar o acesso de "/cardapio".
const MENU_PATH = "/cardapio";
const LOGIN_PATH = "/login";

function matches(pathname: string, base: string): boolean {
  return pathname === base || pathname.startsWith(`${base}/`);
}

/** Página do cliente (cardápio online), sem nenhuma relação com sessão. */
export function isCustomerPath(pathname: string): boolean {
  return matches(pathname, MENU_PATH);
}

export function isPublicPath(pathname: string): boolean {
  return isCustomerPath(pathname) || matches(pathname, LOGIN_PATH);
}
