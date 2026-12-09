import fs from "node:fs";
import path from "node:path";

export type FormatoEncarte = "jpg" | "jpeg" | "png" | "webp";

export interface ImagemEncarteEncontrada {
  nomeArquivo: string;
  caminhoCompleto: string;
  formato: FormatoEncarte;
  tamanhoEmBytes: number;
  mercadoInferido: string | null;
}

export interface PlanoLoteEncartes {
  totalArquivos: number;
  porMercado: Record<string, ImagemEncarteEncontrada[]>;
}

const EXTENSOES_VALIDAS = new Set<FormatoEncarte>(["jpg", "jpeg", "png", "webp"]);

function normalizarNomePastaParaMercado(nomePasta: string): string {
  return nomePasta
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function listarImagensEncarte(
  dirRaiz: string,
  mercadoFallback: string | null = null
): ImagemEncarteEncontrada[] {
  const raizAbs = path.resolve(dirRaiz);
  if (!fs.existsSync(raizAbs)) return [];

  const resultados: ImagemEncarteEncontrada[] = [];

  function percorrer(dirAtual: string) {
    for (const entry of fs.readdirSync(dirAtual, { withFileTypes: true })) {
      const caminhoCompleto = path.join(dirAtual, entry.name);
      if (entry.isDirectory()) {
        percorrer(caminhoCompleto);
        continue;
      }

      const ext = path.extname(entry.name).replace(".", "").toLowerCase() as FormatoEncarte;
      if (!EXTENSOES_VALIDAS.has(ext)) continue;

      const rel = path.relative(raizAbs, dirAtual);
      const primeiraSubpasta = rel ? rel.split(path.sep)[0] : "";
      const mercadoInferido = primeiraSubpasta
        ? normalizarNomePastaParaMercado(primeiraSubpasta)
        : mercadoFallback;

      const stats = fs.statSync(caminhoCompleto);
      resultados.push({
        nomeArquivo: entry.name,
        caminhoCompleto,
        formato: ext,
        tamanhoEmBytes: stats.size,
        mercadoInferido,
      });
    }
  }

  percorrer(raizAbs);
  return resultados.sort((a, b) => a.caminhoCompleto.localeCompare(b.caminhoCompleto));
}

export function montarPlanoLoteEncartes(
  arquivos: ImagemEncarteEncontrada[],
  mercadoPadrao = "Mercado Não Informado"
): PlanoLoteEncartes {
  const porMercado: Record<string, ImagemEncarteEncontrada[]> = {};
  for (const arq of arquivos) {
    const chave = arq.mercadoInferido?.trim() || mercadoPadrao;
    if (!porMercado[chave]) porMercado[chave] = [];
    porMercado[chave].push(arq);
  }
  return {
    totalArquivos: arquivos.length,
    porMercado,
  };
}
