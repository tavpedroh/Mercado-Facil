export const CATEGORIAS_SUPERMERCADO = [
  "Hortifruti",
  "Açougue e Frios",
  "Padaria",
  "Laticínios",
  "Mercearia",
  "Bebidas",
  "Limpeza",
  "Higiene",
] as const;

export type CategoriaSupermercado = (typeof CATEGORIAS_SUPERMERCADO)[number];

function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/['’`]/g, "")
    .toLowerCase()
    .trim();
}

function corresponde(texto: string, palavrasChave: string[]): boolean {
  const regex = new RegExp(`\\b(?:${palavrasChave.join("|")})\\b`, "i");
  return regex.test(texto);
}

/**
 * Classifica um produto em uma das 8 categorias padrão de supermercado,
 * respeitando ordem estrita de precedência para evitar falsos positivos
 * (ex.: "Água Sanitária" -> Limpeza, "Banana D'Água" -> Hortifruti).
 */
export function classificarCategoriaProduto(
  nome: string,
  contextoExtra?: string
): CategoriaSupermercado {
  const nomeLimpo = normalizar(nome);
  const textoBusca = contextoExtra ? `${nomeLimpo} ${normalizar(contextoExtra)}` : nomeLimpo;

  if (!textoBusca) {
    return "Mercearia";
  }

  // 1. Limpeza (antes de Bebidas para evitar "água sanitária" cair em Bebidas)
  if (
    corresponde(textoBusca, [
      "agua sanitaria",
      "detergente",
      "sabao",
      "amaciante",
      "desinfetante",
      "alvejante",
      "multiuso",
      "limpa vidros",
      "esponja",
      "vassoura",
      "saco de lixo",
      "lava roupas",
      "lava loucas",
      "limpeza",
    ])
  ) {
    return "Limpeza";
  }

  // 2. Higiene
  if (
    corresponde(textoBusca, [
      "shampoo",
      "xampu",
      "condicionador",
      "sabonete",
      "creme dental",
      "pasta de dente",
      "desodorante",
      "papel higienico",
      "fralda",
      "absorvente",
      "escova dental",
      "fio dental",
      "enxaguante bucal",
      "higiene",
    ])
  ) {
    return "Higiene";
  }

  // 3. Hortifruti (antes de Bebidas para "banana d'água" nunca cair em Bebidas)
  if (
    corresponde(textoBusca, [
      "banana",
      "banana dagua",
      "maca",
      "laranja",
      "limao",
      "batata",
      "cebola",
      "tomate",
      "alface",
      "couve",
      "cenoura",
      "brocolis",
      "alho",
      "uva",
      "mamao",
      "melancia",
      "abacaxi",
      "manga",
      "morango",
      "abobrinha",
      "pepino",
      "pimentao",
      "verdura",
      "legume",
      "fruta",
      "hortifruti",
    ])
  ) {
    return "Hortifruti";
  }

  // 4. Açougue e Frios
  if (
    corresponde(textoBusca, [
      "carne",
      "picanha",
      "alcatra",
      "patinho",
      "acem",
      "contrafile",
      "frango",
      "peito de frango",
      "coxa",
      "sobrecoxa",
      "peixe",
      "tilapia",
      "salmao",
      "linguica",
      "salsicha",
      "bacon",
      "presunto",
      "mortadela",
      "peito de peru",
      "queijo",
      "mussarela",
      "acougue",
      "frios",
    ])
  ) {
    return "Açougue e Frios";
  }

  // 5. Padaria
  if (
    corresponde(textoBusca, [
      "pao",
      "pao frances",
      "pao de forma",
      "bisnaguinha",
      "bolo",
      "croissant",
      "brioche",
      "torrada",
      "rosca",
      "padaria",
    ])
  ) {
    return "Padaria";
  }

  // 6. Laticínios
  if (
    corresponde(textoBusca, [
      "leite",
      "iogurte",
      "manteiga",
      "margarina",
      "requeijao",
      "creme de leite",
      "leite condensado",
      "nata",
      "laticinios",
    ])
  ) {
    return "Laticínios";
  }

  // 7. Bebidas (nunca casar "agua" isolada)
  if (
    corresponde(textoBusca, [
      "refrigerante",
      "coca",
      "guarana",
      "fanta",
      "sprite",
      "suco",
      "cerveja",
      "vinho",
      "energetico",
      "agua mineral",
      "agua com gas",
      "agua sem gas",
      "agua de coco",
      "cha gelado",
      "bebida",
      "bebidas",
    ])
  ) {
    return "Bebidas";
  }

  // 8. Mercearia (fallback)
  return "Mercearia";
}
