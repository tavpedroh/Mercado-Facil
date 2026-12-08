import {
  ingerirOfertasNoBanco,
  type RelatorioIngestaoMercado,
} from "./ingestaoService";
import type { FonteMercadoConfig, OfertaColetada } from "./mercadosNovaFriburgo";
import {
  obterFontesPorCidade,
  type CidadeSlug,
  type FonteMercadoCidade,
} from "./mercadosPorCidade";
import { extrairOfertasDeVtex } from "./parsers/vtexParser";
import {
  extrairOfertasDeJsonLd,
  extrairOfertasDeTextoEncarte,
} from "./parsers/jsonLdParser";
import {
  extrairOfertasDeImagemComIaLocal,
  type OpcoesExtratorAi,
} from "./parsers/extratorImagemAi";

export interface OpcoesColetaCidade {
  cidade?: CidadeSlug;
  mercadosIds?: string[];
  limitePorMercado?: number;
  dryRun?: boolean;
  rateLimitMs?: number;
  timeoutMs?: number;
  iaLocal?: OpcoesExtratorAi;
}

export interface RelatorioColetaCidade extends RelatorioIngestaoMercado {
  cidade: string;
  estrategia: string;
  tipoErro?: "timeout" | "http" | "desconhecido";
  aviso?: string;
  amostra?: Array<{ nome: string; preco: number; desconto: number; categoria: string }>;
}

export function classificarErroColeta(
  err: unknown,
  nomeMercado: string,
  timeoutMs: number
): { mensagem: string; tipoErro: "timeout" | "http" | "desconhecido" } {
  if (err instanceof Error) {
    if (err.name === "TimeoutError" || err.name === "AbortError") {
      return {
        mensagem: `Timeout (${timeoutMs}ms) na coleta de ${nomeMercado}.`,
        tipoErro: "timeout",
      };
    }
    if (/^HTTP \d{3}/.test(err.message)) {
      return { mensagem: err.message, tipoErro: "http" };
    }
    return { mensagem: err.message, tipoErro: "desconhecido" };
  }
  return { mensagem: String(err), tipoErro: "desconhecido" };
}

function adaptarParaFonteBase(fonte: FonteMercadoCidade): FonteMercadoConfig {
  return {
    ...fonte,
    estrategia: fonte.estrategia === "texto-encarte" ? "texto-encarte" : "json-ld",
  };
}

export async function coletarOfertasPorCidade(
  opcoes: OpcoesColetaCidade = {}
): Promise<RelatorioColetaCidade[]> {
  const cidade = opcoes.cidade ?? "niteroi";
  const fontes = obterFontesPorCidade(cidade, opcoes.mercadosIds);
  const limite = Math.max(1, Math.min(50, opcoes.limitePorMercado ?? 20));
  const timeoutMs = opcoes.timeoutMs ?? 15000;
  const rateLimitMs = opcoes.rateLimitMs ?? 800;

  const relatorios: RelatorioColetaCidade[] = [];

  for (let i = 0; i < fontes.length; i++) {
    const fonte = fontes[i];

    try {
      if (fonte.estrategia === "imagem-ia") {
        relatorios.push({
          mercado: fonte.nome,
          cidade: fonte.cidade,
          estrategia: fonte.estrategia,
          coletadas: 0,
          validas: 0,
          criadas: 0,
          atualizadas: 0,
          ignoradas: 0,
          erro: `Fonte '${fonte.id}' usa encarte por imagem — execute com --imagem <arquivo.jpg> --mercado ${fonte.id}.`,
        });
        continue;
      }

      let ofertas: OfertaColetada[] = [];
      let avisoFallback: string | undefined;

      if (fonte.estrategia === "vtex") {
        const url = `${fonte.ofertasUrl}?_from=0&_to=${limite - 1}`;
        const response = await fetch(url, {
          headers: {
            "User-Agent": "MercadoFacilBot/1.0 (+RJ)",
            Accept: "application/json",
          },
          signal: AbortSignal.timeout(timeoutMs),
        });

        if (!response.ok) {
          throw new Error(`HTTP ${response.status} ao consultar VTEX (${fonte.nome})`);
        }

        const json = await response.json();
        ofertas = extrairOfertasDeVtex(json, fonte.nome);
      } else {
        const response = await fetch(fonte.ofertasUrl, {
          headers: {
            "User-Agent": "MercadoFacilBot/1.0 (+RJ)",
            Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8",
          },
          signal: AbortSignal.timeout(timeoutMs),
        });

        if (!response.ok) {
          throw new Error(`HTTP ${response.status} ao acessar ${fonte.ofertasUrl}`);
        }

        const html = await response.text();
        ofertas = extrairOfertasDeJsonLd(html, fonte.nome);

        if (ofertas.length === 0) {
          const textoLimpo = html
            .replace(/<script[\s\S]*?<\/script>/gi, "\n")
            .replace(/<style[\s\S]*?<\/style>/gi, "\n")
            .replace(/<[^>]+>/g, " ");
          ofertas = extrairOfertasDeTextoEncarte(textoLimpo, fonte.nome);
          if (ofertas.length === 0) {
            avisoFallback = `Fallback texto-encarte acionado para ${fonte.nome} após JSON-LD vazio, mas nenhuma oferta foi extraída.`;
          }
        }
      }

      const relatorioBase = await ingerirOfertasNoBanco(adaptarParaFonteBase(fonte), ofertas, {
        dryRun: opcoes.dryRun,
      });

      relatorios.push({
        ...relatorioBase,
        cidade: fonte.cidade,
        estrategia: fonte.estrategia,
        ...(avisoFallback ? { aviso: avisoFallback } : {}),
        amostra: ofertas.slice(0, 3).map((o) => ({
          nome: o.nome,
          preco: o.preco,
          desconto: o.desconto,
          categoria: o.categoria,
        })),
      });
    } catch (err) {
      const { mensagem, tipoErro } = classificarErroColeta(err, fonte.nome, timeoutMs);
      relatorios.push({
        mercado: fonte.nome,
        cidade: fonte.cidade,
        estrategia: fonte.estrategia,
        coletadas: 0,
        validas: 0,
        criadas: 0,
        atualizadas: 0,
        ignoradas: 0,
        tipoErro,
        erro: mensagem,
      });
    }

    if (i < fontes.length - 1 && rateLimitMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, rateLimitMs));
    }
  }

  return relatorios;
}

export async function importarEncarteImagem(
  caminhoImagem: string,
  fonte: FonteMercadoCidade,
  opcoes: { iaLocal: OpcoesExtratorAi; dryRun?: boolean }
): Promise<RelatorioColetaCidade> {
  const ofertas = await extrairOfertasDeImagemComIaLocal(
    caminhoImagem,
    fonte.nome,
    opcoes.iaLocal
  );

  const relatorioBase = await ingerirOfertasNoBanco(adaptarParaFonteBase(fonte), ofertas, {
    dryRun: opcoes.dryRun,
  });

  return {
    ...relatorioBase,
    cidade: fonte.cidade,
    estrategia: "imagem-ia",
    amostra: ofertas.slice(0, 5).map((o) => ({
      nome: o.nome,
      preco: o.preco,
      desconto: o.desconto,
      categoria: o.categoria,
    })),
  };
}
