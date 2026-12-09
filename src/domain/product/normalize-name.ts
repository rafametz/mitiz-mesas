// Padroniza o nome de produto que veio todo em caixa alta ("PICANHA DO CHEF"
// vira "Picanha do Chef"). Só mexe na formatação: letras, acentos, espaços e
// pontuação continuam exatamente como estão. Nome que já tem minúscula
// (ex.: "Pão de Alho", "Coca-cola 1L") é considerado correto e não muda.

// Sigla que continua em maiúscula mesmo dentro de um nome padronizado.
const ACRONYMS = new Set(["IPA", "APA", "EPA", "UPA", "BBQ"]);

// Palavras de ligação ficam em minúscula, exceto a primeira ("Pão de Alho").
const CONNECTORS = new Set([
  "a",
  "o",
  "as",
  "os",
  "de",
  "da",
  "do",
  "das",
  "dos",
  "e",
  "em",
  "com",
  "sem",
  "para",
  "pra",
  "por",
  "ao",
  "na",
  "no",
  "nas",
  "nos",
]);

// Unidade solta depois de número ("240 ML" vira "240 ml"). Litro fica "L".
const LOOSE_UNITS = new Set(["ml", "g", "gr", "kg", "l", "cm", "mm", "un"]);

// "gr." e "ml)" também contam como unidade (pontuação no fim é ignorada).
function isLooseUnit(word: string): boolean {
  return LOOSE_UNITS.has(word.replace(/\W+$/u, ""));
}

/** Todo em caixa alta? Medidas coladas no número ("473ml") não contam. */
export function isAllCaps(name: string): boolean {
  const letters = name.replace(/[\p{L}\p{N}]*\d[\p{L}\p{N}]*/gu, "").replace(/[^\p{L}]/gu, "");
  return letters.length > 0 && letters === letters.toUpperCase();
}

function capitalize(token: string): string {
  return token.charAt(0).toUpperCase() + token.slice(1).toLowerCase();
}

// "350ML" vira "350ml" e "5L" continua "5L". Se começa com letra, ela sobe.
function formatMeasure(token: string): string {
  const lower = token.toLowerCase().replace(/(\d)l(?![\p{L}])/gu, "$1L");
  return /^\p{L}/u.test(lower) ? lower.charAt(0).toUpperCase() + lower.slice(1) : lower;
}

function formatToken(token: string): string {
  if (/\d/.test(token)) return formatMeasure(token);
  if (ACRONYMS.has(token.toUpperCase())) return token.toUpperCase();
  return capitalize(token);
}

export function normalizeProductName(name: string): string {
  if (!isAllCaps(name)) return name;

  const parts = name.split(/( +)/); // mantém os espaços exatamente como estavam
  let previousWord = "";
  let isFirstWord = true;

  const result = parts.map((part) => {
    if (part === "" || /^ +$/.test(part)) return part;

    const lower = part.toLowerCase();
    let formatted: string;
    if (!isFirstWord && CONNECTORS.has(lower)) {
      formatted = lower;
    } else if (isLooseUnit(lower) && /\d$/.test(previousWord)) {
      formatted = lower.replace(/^l(?=\W*$)/, "L");
    } else {
      formatted = part.replace(/[\p{L}\p{N}]+/gu, formatToken);
    }

    previousWord = part;
    isFirstWord = false;
    return formatted;
  });

  return result.join("");
}
