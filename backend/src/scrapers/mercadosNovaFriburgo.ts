import { UNIDADES_PRODUTO } from "../models/Produto";

export type UnidadeProduto = (typeof UNIDADES_PRODUTO)[number];

export type EstrategiaColeta = "json-ld" | "texto-encarte" | "local-ai";

export interface FonteMercadoConfig {
  id: string;
  nome: string;
  cidade: string;
  endereco: string;
  horarioFuncionamento: string;
  coordenadas: { lat: number; lng: number };
  siteUrl: string;
  ofertasUrl: string;
  estrategia: EstrategiaColeta;
  ativo: boolean;
}

export interface OfertaColetada {
  nome: string;
  descricao?: string;
  marca?: string;
  unidade: UnidadeProduto;
  preco: number;
  desconto: number;
  categoria: string;
  mercado: string;
  imagemUrl?: string;
  codigoBarras?: string;
  validadeOferta?: Date;
  fonteUrl?: string;
}

export interface ColetorOfertas {
  readonly fonte: FonteMercadoConfig;
  coletar(): Promise<OfertaColetada[]>;
}

/**
 * Principais redes de supermercados atuantes em Nova Friburgo - RJ.
 */
export const MERCADOS_NOVA_FRIBURGO: FonteMercadoConfig[] = [
  {
    id: "serra-azul",
    nome: "Supermercado Serra Azul",
    cidade: "Nova Friburgo - RJ",
    endereco: "Centro, Nova Friburgo - RJ",
    horarioFuncionamento: "Seg a Sáb, 08h às 21h",
    coordenadas: { lat: -22.2865, lng: -42.5322 },
    siteUrl: "https://www.serraazulsupermercados.com.br",
    ofertasUrl: "https://www.serraazulsupermercados.com.br",
    estrategia: "json-ld",
    ativo: true,
  },
  {
    id: "casa-friburgo",
    nome: "Casa Friburgo Supermercados",
    cidade: "Nova Friburgo - RJ",
    endereco: "Av. Alberto Braune - Centro, Nova Friburgo - RJ",
    horarioFuncionamento: "Seg a Sáb, 08h às 21h",
    coordenadas: { lat: -22.2849, lng: -42.5338 },
    siteUrl: "https://www.casafriburgo.com.br",
    ofertasUrl: "https://www.casafriburgo.com.br",
    estrategia: "json-ld",
    ativo: true,
  },
  {
    id: "rede-supermarket",
    nome: "Rede Supermarket - Nova Friburgo",
    cidade: "Nova Friburgo - RJ",
    endereco: "Av. Alberto Braune - Centro, Nova Friburgo - RJ",
    horarioFuncionamento: "Todos os dias, 08h às 21h",
    coordenadas: { lat: -22.2827, lng: -42.5331 },
    siteUrl: "https://redesupermarket.com.br",
    ofertasUrl: "https://redesupermarket.com.br/encarte",
    estrategia: "json-ld",
    ativo: true,
  },
  {
    id: "atacadao-nf",
    nome: "Atacadão - Nova Friburgo",
    cidade: "Nova Friburgo - RJ",
    endereco: "Av. Gov. Roberto Silveira, 302 - Duas Pedras, Nova Friburgo - RJ",
    horarioFuncionamento: "Seg a Sáb, 07h às 21h",
    coordenadas: { lat: -22.2641, lng: -42.5315 },
    siteUrl: "https://www.atacadao.com.br",
    ofertasUrl: "https://www.atacadao.com.br",
    estrategia: "json-ld",
    ativo: true,
  },
];

export function obterFontesAtivas(idsFiltro?: string[]): FonteMercadoConfig[] {
  const ativas = MERCADOS_NOVA_FRIBURGO.filter((m) => m.ativo);
  if (!idsFiltro || idsFiltro.length === 0) {
    return ativas;
  }

  const idsNormalizados = new Set(idsFiltro.map((id) => id.trim().toLowerCase()));
  return ativas.filter((fonte) => idsNormalizados.has(fonte.id.toLowerCase()));
}
