import type { OfertaColetada } from "../mercadosNovaFriburgo";
import { inferirCategoria, inferirUnidade } from "./jsonLdParser";

export interface ProdutoVtexBruto {
  productName?: string;
  brand?: string;
  categories?: string[];
  link?: string;
  description?: string;
  items?: Array<{
    ean?: string;
    images?: Array<{ imageUrl?: string }>;
    sellers?: Array<{
      commertialOffer?: {
        Price?: number;
        ListPrice?: number;
        IsAvailable?: boolean;
        AvailableQuantity?: number;
      };
    }>;
  }>;
}

export function extrairOfertasDeVtex(
  produtosJson: unknown,
  nomeMercado: string
): OfertaColetada[] {
  if (!Array.isArray(produtosJson)) {
    return [];
  }

  const ofertas: OfertaColetada[] = [];

  for (const itemBruto of produtosJson) {
    if (!itemBruto || typeof itemBruto !== "object") continue;

    const bruto = itemBruto as ProdutoVtexBruto;
    const nomeProduto = typeof bruto.productName === "string" ? bruto.productName.trim() : "";
    if (nomeProduto.length < 2) continue;

    let precoBase: number | null = null;
    let descontoPercentual = 0;
    let imagemUrl: string | undefined;
    let codigoBarras: string | undefined;

    if (Array.isArray(bruto.items)) {
      for (const sku of bruto.items) {
        if (!imagemUrl && Array.isArray(sku.images)) {
          const img = sku.images.find(
            (i) => typeof i.imageUrl === "string" && i.imageUrl.startsWith("http")
          );
          if (img?.imageUrl) imagemUrl = img.imageUrl;
        }

        if (!codigoBarras && typeof sku.ean === "string") {
          const eanLimpo = sku.ean.replace(/\D/g, "");
          if (/^\d{8,14}$/.test(eanLimpo)) {
            codigoBarras = eanLimpo;
          }
        }

        if (!Array.isArray(sku.sellers)) continue;

        for (const seller of sku.sellers) {
          const offer = seller.commertialOffer;
          if (!offer) continue;
          if (offer.IsAvailable === false) continue;
          if (typeof offer.AvailableQuantity === "number" && offer.AvailableQuantity <= 0) continue;
          if (typeof offer.Price !== "number" || !Number.isFinite(offer.Price) || offer.Price <= 0) {
            continue;
          }

          const price = offer.Price;
          const listPriceValido =
            typeof offer.ListPrice === "number" &&
            Number.isFinite(offer.ListPrice) &&
            offer.ListPrice > price;
          const listPrice = listPriceValido ? (offer.ListPrice as number) : price;
          const desconto =
            listPrice > price
              ? Number((((listPrice - price) / listPrice) * 100).toFixed(2))
              : 0;

          if (precoBase === null || price < precoBase - (precoBase * descontoPercentual) / 100) {
            precoBase = Number(listPrice.toFixed(2));
            descontoPercentual = desconto;
          }
        }
      }
    }

    if (precoBase === null || precoBase <= 0) continue;

    const textoCategoria = [nomeProduto, ...(bruto.categories ?? [])].join(" ");

    const descricaoLimpa =
      typeof bruto.description === "string"
        ? bruto.description.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()
        : "";
    const descricaoResumida =
      descricaoLimpa.length > 140
        ? `${descricaoLimpa.slice(0, 137).trimEnd()}...`
        : descricaoLimpa || undefined;

    ofertas.push({
      nome: nomeProduto,
      descricao: descricaoResumida,
      marca: typeof bruto.brand === "string" && bruto.brand.trim() ? bruto.brand.trim() : undefined,
      unidade: inferirUnidade(nomeProduto),
      preco: precoBase,
      desconto: descontoPercentual,
      categoria: inferirCategoria(textoCategoria),
      mercado: nomeMercado,
      imagemUrl,
      codigoBarras,
      fonteUrl: typeof bruto.link === "string" ? bruto.link : undefined,
    });
  }

  return ofertas;
}
