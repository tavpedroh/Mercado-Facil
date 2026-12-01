import { CIDADES, MERCADOS_POR_CIDADE } from "../constants/mercados.ts";
import type { Produto } from "../types/produto.ts";
import type { CidadeDisponivel } from "../constants/mercados.ts";

/**
 * Remove acentos de uma string.
 */
function removerAcentos(str: string): string {
  return str.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

/**
 * Normaliza uma string para comparação case-insensitive e sem acentos.
 */
function normalizarParaComparacao(str: string | null): string {
  if (!str) return "";
  return removerAcentos(str).toLowerCase();
}

export function obterMercadosDaCidade(cidade: CidadeDisponivel): string[] {
  const mercados = MERCADOS_POR_CIDADE[cidade];
  return Object.keys(mercados);
}

export function obterCidadeDoMercado(nomeMercado: string): CidadeDisponivel | null {
  const nomeNormalizado = normalizarParaComparacao(nomeMercado);

  for (const cidade of CIDADES) {
    const mercadosDaCidade = MERCADOS_POR_CIDADE[cidade];
    for (const nomeMercadoCidade of Object.keys(mercadosDaCidade)) {
      if (normalizarParaComparacao(nomeMercadoCidade) === nomeNormalizado) {
        return cidade;
      }
    }
  }

  return null;
}

export function filtrarProdutosPorCidade(
  produtos: Produto[],
  cidade: CidadeDisponivel | null
): Produto[] {
  if (cidade === null) {
    return [...produtos];
  }

  return produtos.filter((produto) => obterCidadeDoMercado(produto.mercado) === cidade);
}

const CHAVE_LOCALSTORAGE = "mercadofacil:cidade:v1";

export function carregarCidadeSalva(): CidadeDisponivel | null {
  if (typeof localStorage === "undefined") {
    return null;
  }

  try {
    const valor = localStorage.getItem(CHAVE_LOCALSTORAGE);
    if (!valor) return null;

    // Validação simples para garantir que o valor retornado é uma das cidades válidas
    const cidadeDeserializada: CidadeDisponivel | null = valor as CidadeDisponivel;
    
    if (CIDADES.includes(cidadeDeserializada)) {
      return cidadeDeserializada;
    }

    return null;
  } catch {
    // Em caso de erro ao ler o localStorage, retorna null para segurança.
    return null;
  }
}

export function salvarCidade(cidade: CidadeDisponivel | null): void {
  if (typeof localStorage === "undefined") {
    return;
  }

  try {
    // Se for null, removemos a chave. Caso contrário, salvamos o valor.
    if (cidade === null) {
      localStorage.removeItem(CHAVE_LOCALSTORAGE);
    } else {
      localStorage.setItem(CHAVE_LOCALSTORAGE, cidade);
    }
  } catch {
    // Em caso de erro ao escrever no localStorage (ex: quota cheia), ignoramos silenciosamente.
  }
}
