import Mercado from "../models/Mercado";
import Produto from "../models/Produto";
import { escapeRegex } from "../validators/common";
import { anexarSnapshotHistorico } from "../utils/historicoPrecos";
import { criarProdutoSchema } from "../validators/produtoValidator";
import {
  obterFontesAtivas,
  type FonteMercadoConfig,
  type OfertaColetada,
} from "./mercadosNovaFriburgo";
import {
  extrairOfertasDeJsonLd,
  extrairOfertasDeTextoEncarte,
} from "./parsers/jsonLdParser";
import { extrairOfertasComIaLocal, type OpcoesExtratorAi } from "./parsers/extratorLocalAi";

export interface RelatorioIngestaoMercado {
  mercado: string;
  coletadas: number;
  validas: number;
  criadas: number;
  atualizadas: number;
  ignoradas: number;
  erro?: string;
}

export interface OpcoesColetaNovaFriburgo {
  mercadosIds?: string[];
  dryRun?: boolean;
  rateLimitMs?: number;
  timeoutMs?: number;
  iaLocal?: OpcoesExtratorAi;
}

export async function ingerirOfertasNoBanco(
  fonte: FonteMercadoConfig,
  ofertas: OfertaColetada[],
  opcoes?: { dryRun?: boolean }
): Promise<RelatorioIngestaoMercado> {
  const relatorio: RelatorioIngestaoMercado = {
    mercado: fonte.nome,
    coletadas: ofertas.length,
    validas: 0,
    criadas: 0,
    atualizadas: 0,
    ignoradas: 0,
  };

  const ofertasValidadas = [];
  for (const oferta of ofertas) {
    const resultado = criarProdutoSchema.safeParse({
      ...oferta,
      mercado: fonte.nome,
      imagemUrl: oferta.imagemUrl || "",
      codigoBarras: oferta.codigoBarras || "",
    });

    if (resultado.success) {
      ofertasValidadas.push(resultado.data);
      relatorio.validas += 1;
    } else {
      relatorio.ignoradas += 1;
    }
  }

  if (opcoes?.dryRun || ofertasValidadas.length === 0) {
    return relatorio;
  }

  const mercadoDoc = await Mercado.findOneAndUpdate(
    { nome: fonte.nome },
    {
      $setOnInsert: {
        nome: fonte.nome,
        endereco: fonte.endereco,
        horarioFuncionamento: fonte.horarioFuncionamento,
        localizacao: {
          type: "Point",
          coordinates: [fonte.coordenadas.lng, fonte.coordenadas.lat],
        },
      },
    },
    { upsert: true, new: true }
  );

  const mercadoId = mercadoDoc._id;

  for (const item of ofertasValidadas) {
    const filtroExistente = item.codigoBarras
      ? { mercadoId, codigoBarras: item.codigoBarras }
      : { mercadoId, nome: new RegExp(`^${escapeRegex(item.nome)}$`, "i") };

    const existente = await Produto.findOne(filtroExistente);

    const payloadPersistencia = {
      nome: item.nome,
      descricao: item.descricao,
      marca: item.marca,
      unidade: item.unidade,
      preco: item.preco,
      desconto: item.desconto,
      categoria: item.categoria,
      mercado: fonte.nome,
      mercadoId,
      imagemUrl: item.imagemUrl || undefined,
      codigoBarras: item.codigoBarras || undefined,
      validadeOferta: item.validadeOferta,
    };

    if (existente) {
      const historicoAtualizado = anexarSnapshotHistorico(
        Array.from(existente.historicoPrecos ?? []),
        {
          preco: item.preco,
          desconto: item.desconto ?? 0,
        }
      );
      await Produto.findByIdAndUpdate(existente._id, {
        $set: { ...payloadPersistencia, historicoPrecos: historicoAtualizado },
      });
      relatorio.atualizadas += 1;
    } else {
      await Produto.create({
        ...payloadPersistencia,
        historicoPrecos: anexarSnapshotHistorico([], {
          preco: item.preco,
          desconto: item.desconto ?? 0,
        }),
      });
      relatorio.criadas += 1;
    }
  }

  return relatorio;
}

export async function coletarEIngerirNovaFriburgo(
  opcoes?: OpcoesColetaNovaFriburgo
): Promise<RelatorioIngestaoMercado[]> {
  const fontes = obterFontesAtivas(opcoes?.mercadosIds);
  const timeoutMs = opcoes?.timeoutMs ?? 15000;
  const rateLimitMs = opcoes?.rateLimitMs ?? 1000;
  const relatorios: RelatorioIngestaoMercado[] = [];

  for (let i = 0; i < fontes.length; i++) {
    const fonte = fontes[i];

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);

      let html: string;
      try {
        const response = await fetch(fonte.ofertasUrl, {
          headers: {
            "User-Agent": "MercadoFacilBot/1.0 (+NovaFriburgo-RJ)",
            Accept: "text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8",
          },
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error(`HTTP ${response.status} ao acessar ${fonte.ofertasUrl}`);
        }

        html = await response.text();
      } finally {
        clearTimeout(timer);
      }

      let ofertas = extrairOfertasDeJsonLd(html, fonte.nome);

      if (ofertas.length === 0) {
        const textoLimpo = html
          .replace(/<script[\s\S]*?<\/script>/gi, "\n")
          .replace(/<style[\s\S]*?<\/style>/gi, "\n")
          .replace(/<[^>]+>/g, " ");

        ofertas = extrairOfertasDeTextoEncarte(textoLimpo, fonte.nome);

        if (ofertas.length === 0 && opcoes?.iaLocal) {
          ofertas = await extrairOfertasComIaLocal(
            textoLimpo.slice(0, 6000),
            fonte.nome,
            opcoes.iaLocal
          );
        }
      }

      const relatorio = await ingerirOfertasNoBanco(fonte, ofertas, {
        dryRun: opcoes?.dryRun,
      });
      relatorios.push(relatorio);
    } catch (err) {
      relatorios.push({
        mercado: fonte.nome,
        coletadas: 0,
        validas: 0,
        criadas: 0,
        atualizadas: 0,
        ignoradas: 0,
        erro: err instanceof Error ? err.message : String(err),
      });
    }

    if (i < fontes.length - 1 && rateLimitMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, rateLimitMs));
    }
  }

  return relatorios;
}
