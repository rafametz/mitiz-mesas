// Busca de endereço por CEP no checkout do cardápio (ViaCEP). O CEP é só
// uma ajuda de preenchimento: não é obrigatório e não vai no pedido.

export function cepDigits(value: string): string {
  return value.replace(/\D/g, "").slice(0, 8);
}

// "01001000" vira "01001-000" enquanto digita.
export function maskCep(value: string): string {
  const digits = cepDigits(value);
  return digits.length > 5 ? `${digits.slice(0, 5)}-${digits.slice(5)}` : digits;
}

export type CepAddress = { street: string; neighborhood: string };

// Resposta do ViaCEP: CEP inexistente volta `{ "erro": true }` com status 200.
// CEP geral de cidade pode vir sem logradouro/bairro; campo vazio fica vazio
// e o cliente completa na mão.
export function parseViaCep(data: unknown): CepAddress | null {
  if (typeof data !== "object" || data === null) return null;
  const record = data as Record<string, unknown>;
  if (record.erro) return null;
  const text = (key: string) => (typeof record[key] === "string" ? record[key].trim() : "");
  return { street: text("logradouro"), neighborhood: text("bairro") };
}
