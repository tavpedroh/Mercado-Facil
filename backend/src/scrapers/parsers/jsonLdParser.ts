import { UNIDADES_PRODUTO } from "../../models/Produto";
import type { OfertaColetada } from "../mercadosNovaFriburgo";
import {
  classificarCategoriaProduto,
  type CategoriaSupermercado,
} from "./classificadorCategorias";

type UnidadeValida = (typeof UNIDADES_PRODUTO)[number];

export function inferirCategoria(nome: string, contextoExtra?: string): CategoriaSupermercado {
  return classificarCategoriaProduto(nome, contextoExtra);
}

export function inferirUnidade(nome: string): UnidadeValida {
  const n = nome
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

  if (/\d+\s*kg\b|\bquilograma/.test(n)) return "kg";
  if (/\d+\s*ml\b|\bmililitro/.test(n)) return "ml";
  if (/\d+\s*g\b|\bgrama/.test(n)) return "g";
  if (/\d+\s*l\b|\blitro/.test(n)) return "L";
  if (/\bpct\b|\bpacote/.test(n)) return "pct";
  if (/\bcx\b|\bcaixa/.test(n)) return "cx";

  return "un";
}

function parseNumeroPreco(valor: unknown): number | null {
  if (typeof valor === "number" && Number.isFinite(valor) && valor > 0) {
    return Number(valor.toFixed(2));
  }
  if (typeof valor === "string") {
    const limpo = valor
      .replace(/R\$/gi, "")
      .replace(/\s+/g, "")
      .replace(/\.(?=\d{3}(?:[,.]|$))/g, "")
      .replace(",", ".");
    const num = Number(limpo);
    if (Number.isFinite(num) && num > 0) {
      return Number(num.toFixed(2));
    }
  }
  return null;
}

function coletarNosProduto(no: unknown, acumulado: Record<string, unknown>[]): void {
  if (!no || typeof no !== "object") return;

  if (Array.isArray(no)) {
    for (const item of no) {
      coletarNosProduto(item, acumulado);
    }
    return;
  }

  const obj = no as Record<string, unknown>;
  const tipo = obj["@type"];
  const tipos = Array.isArray(tipo) ? tipo : [tipo];

  if (tipos.includes("Product")) {
    acumulado.push(obj);
    return;
  }

  if (Array.isArray(obj["@graph"])) {
    coletarNosProduto(obj["@graph"], acumulado);
  }

  if (Array.isArray(obj.itemListElement)) {
    for (const el of obj.itemListElement) {
      if (el && typeof el === "object") {
        const rec = el as Record<string, unknown>;
        coletarNosProduto(rec.item ?? rec.itemOffered ?? rec, acumulado);
      }
    }
  }

  if (obj.itemOffered) {
    coletarNosProduto(obj.itemOffered, acumulado);
  }
}

function extrairImagemUrl(imagem: unknown): string | undefined {
  if (typeof imagem === "string" && imagem.startsWith("http")) return imagem;
  if (Array.isArray(imagem)) {
    for (const item of imagem) {
      const encontrada = extrairImagemUrl(item);
      if (encontrada) return encontrada;
    }
  }
  if (imagem && typeof imagem === "object") {
    const url = (imagem as Record<string, unknown>).url;
    if (typeof url === "string" && url.startsWith("http")) return url;
  }
  return undefined;
}

export function extrairOfertasDeJsonLd(html: string, nomeMercado: string): OfertaColetada[] {
  const regexScript =
    /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  const ofertas: OfertaColetada[] = [];

  let match: RegExpExecArray | null;
  while ((match = regexScript.exec(html)) !== null) {
    const rawJson = match[1]?.trim();
    if (!rawJson) continue;

    let parsed: unknown;
    try {
      parsed = JSON.parse(rawJson);
    } catch {
      continue;
    }

    const produtosJson: Record<string, unknown>[] = [];
    coletarNosProduto(parsed, produtosJson);

    for (const item of produtosJson) {
      const nome = typeof item.name === "string" ? item.name.trim() : "";
      if (nome.length < 2) continue;

      const offersRaw = item.offers ?? item.offer;
      const offer = (Array.isArray(offersRaw) ? offersRaw[0] : offersRaw) as
        | Record<string, unknown>
        | undefined;
      if (!offer || typeof offer !== "object") continue;

      const precoAtual = parseNumeroPreco(offer.price ?? offer.lowPrice);
      if (!precoAtual) continue;

      const precoOriginal = parseNumeroPreco(
        offer.highPrice ?? (offer.listPrice as Record<string, unknown> | undefined)?.value
      );
      let precoBase = precoAtual;
      let desconto = 0;

      if (precoOriginal && precoOriginal > precoAtual) {
        precoBase = precoOriginal;
        desconto = Number((((precoOriginal - precoAtual) / precoOriginal) * 100).toFixed(2));
      }

      const brandRaw = item.brand;
      const marca =
        typeof brandRaw === "string"
          ? brandRaw.trim()
          : brandRaw && typeof brandRaw === "object" && typeof (brandRaw as Record<string, unknown>).name === "string"
            ? String((brandRaw as Record<string, unknown>).name).trim()
            : undefined;

      const gtinRaw = item.gtin13 ?? item.gtin14 ?? item.gtin8 ?? item.gtin;
      const gtinLimpo =
        typeof gtinRaw === "string" || typeof gtinRaw === "number"
          ? String(gtinRaw).replace(/\D/g, "")
          : "";
      const codigoBarras = /^\d{8,14}$/.test(gtinLimpo) ? gtinLimpo : undefined;

      let validadeOferta: Date | undefined;
      if (typeof offer.priceValidUntil === "string") {
        const dt = new Date(offer.priceValidUntil);
        if (!Number.isNaN(dt.getTime())) {
          validadeOferta = dt;
        }
      }

      const descLimpa = typeof item.description === "string" ? item.description.replace(/\s+/g, " ").trim() : "";
      const descricaoResumida =
        descLimpa.length > 140 ? `${descLimpa.slice(0, 137).trimEnd()}...` : descLimpa || undefined;

      ofertas.push({
        nome,
        descricao: descricaoResumida,
        marca: marca || undefined,
        unidade: inferirUnidade(nome),
        preco: precoBase,
        desconto,
        categoria: inferirCategoria(nome),
        mercado: nomeMercado,
        imagemUrl: extrairImagemUrl(item.image),
        codigoBarras,
        validadeOferta,
      });
    }
  }

  return ofertas;
}

export function extrairOfertasDeTextoEncarte(texto: string, nomeMercado: string): OfertaColetada[] {
  const linhas = texto.split(/\r?\n/);
  const ofertas: OfertaColetada[] = [];

  for (const linhaBruta of linhas) {
    const linha = linhaBruta.trim();
    if (linha.length < 6) continue;

    // Padrão 1: "Produto X de R$ 29,90 por R$ 24,90"
    const matchDePor = linha.match(
      /^(.+?)\s+(?:[-–|]\s*)?de\s+R\$\s*([\d.,]+)\s+por\s+R\$\s*([\d.,]+)/i
    );
    if (matchDePor) {
      const nome = matchDePor[1].replace(/[-–|:]+$/, "").trim();
      const precoOriginal = parseNumeroPreco(matchDePor[2]);
      const precoPromocional = parseNumeroPreco(matchDePor[3]);

      if (nome.length >= 2 && precoOriginal && precoPromocional && precoPromocional <= precoOriginal) {
        const desconto = Number(
          (((precoOriginal - precoPromocional) / precoOriginal) * 100).toFixed(2)
        );
        ofertas.push({
          nome,
          unidade: inferirUnidade(nome),
          preco: precoOriginal,
          desconto,
          categoria: inferirCategoria(nome),
          mercado: nomeMercado,
        });
      }
      continue;
    }

    // Padrão 2: "Produto X - R$ 24,90" ou "Produto X R$ 24,90"
    const matchSimples = linha.match(/^(.+?)\s*(?:[-–|:]\s*|\s+)R\$\s*([\d.,]+)/i);
    if (matchSimples) {
      const nome = matchSimples[1].replace(/[-–|:]+$/, "").trim();
      const preco = parseNumeroPreco(matchSimples[2]);

      if (nome.length >= 2 && preco) {
        ofertas.push({
          nome,
          unidade: inferirUnidade(nome),
          preco,
          desconto: 0,
          categoria: inferirCategoria(nome),
          mercado: nomeMercado,
        });
      }
    }
  }

  return ofertas;
}
