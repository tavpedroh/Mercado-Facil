import type { FonteMercadoConfig } from "./mercadosNovaFriburgo";

export type CidadeSlug = "niteroi" | "nova-friburgo" | "rio-de-janeiro";
export type EstrategiaColetaCidade = "vtex" | "json-ld" | "texto-encarte" | "imagem-ia";

export interface FonteMercadoCidade extends Omit<FonteMercadoConfig, "estrategia"> {
  cidadeSlug: CidadeSlug;
  estrategia: EstrategiaColetaCidade;
}

export interface InfoCidade {
  nome: string;
  slug: CidadeSlug;
  coordenadas: { lat: number; lng: number };
}

export const CIDADES_SUPORTADAS: InfoCidade[] = [
  { nome: "Niterói - RJ", slug: "niteroi", coordenadas: { lat: -22.8833, lng: -43.1036 } },
  {
    nome: "Nova Friburgo - RJ",
    slug: "nova-friburgo",
    coordenadas: { lat: -22.2888, lng: -42.5341 },
  },
  {
    nome: "Rio de Janeiro - RJ",
    slug: "rio-de-janeiro",
    coordenadas: { lat: -22.9519, lng: -43.2103 },
  },
];

export const MERCADOS_POR_CIDADE: Record<CidadeSlug, FonteMercadoCidade[]> = {
  niteroi: [
    {
      id: "prezunic-niteroi",
      nome: "Prezunic",
      cidade: "Niterói - RJ",
      cidadeSlug: "niteroi",
      endereco: "Icaraí / Centro, Niterói - RJ",
      horarioFuncionamento: "Todos os dias, 07h às 22h",
      coordenadas: { lat: -22.9045, lng: -43.1121 },
      siteUrl: "https://www.prezunic.com.br",
      ofertasUrl: "https://www.prezunic.com.br/api/catalog_system/pub/products/search",
      estrategia: "vtex",
      ativo: true,
    },
    {
      id: "hortifruti-niteroi",
      nome: "Hortifruti",
      cidade: "Niterói - RJ",
      cidadeSlug: "niteroi",
      endereco: "Icaraí, Niterói - RJ",
      horarioFuncionamento: "Todos os dias, 07h às 21h",
      coordenadas: { lat: -22.9078, lng: -43.1092 },
      siteUrl: "https://www.hortifruti.com.br",
      ofertasUrl: "https://www.hortifruti.com.br/api/catalog_system/pub/products/search",
      estrategia: "vtex",
      ativo: true,
    },
    {
      id: "guanabara-niteroi",
      nome: "Supermercados Guanabara",
      cidade: "Niterói - RJ",
      cidadeSlug: "niteroi",
      endereco: "São Lourenço, Niterói - RJ",
      horarioFuncionamento: "Seg a Sáb, 07h30 às 22h",
      coordenadas: { lat: -22.8819, lng: -43.1049 },
      siteUrl: "https://www.supermercadosguanabara.com.br",
      ofertasUrl: "https://www.supermercadosguanabara.com.br/produtos",
      estrategia: "texto-encarte",
      ativo: true,
    },
  ],
  "nova-friburgo": [
    {
      id: "serra-azul-nf",
      nome: "Supermercado Serra Azul",
      cidade: "Nova Friburgo - RJ",
      cidadeSlug: "nova-friburgo",
      endereco: "Centro, Nova Friburgo - RJ",
      horarioFuncionamento: "Seg a Sáb, 08h às 21h",
      coordenadas: { lat: -22.2865, lng: -42.5322 },
      siteUrl: "https://www.serraazulsupermercados.com.br",
      ofertasUrl: "https://www.serraazulsupermercados.com.br",
      estrategia: "imagem-ia",
      ativo: true,
    },
    {
      id: "supermarket-nf",
      nome: "Rede Supermarket",
      cidade: "Nova Friburgo - RJ",
      cidadeSlug: "nova-friburgo",
      endereco: "Av. Alberto Braune - Centro, Nova Friburgo - RJ",
      horarioFuncionamento: "Todos os dias, 08h às 21h",
      coordenadas: { lat: -22.2827, lng: -42.5331 },
      siteUrl: "https://redesupermarket.com.br",
      ofertasUrl: "https://redesupermarket.com.br/encarte",
      estrategia: "imagem-ia",
      ativo: true,
    },
    {
      id: "atacadao-nf",
      nome: "Atacadão",
      cidade: "Nova Friburgo - RJ",
      cidadeSlug: "nova-friburgo",
      endereco: "Av. Gov. Roberto Silveira, 302 - Duas Pedras, Nova Friburgo - RJ",
      horarioFuncionamento: "Seg a Sáb, 07h às 21h",
      coordenadas: { lat: -22.2641, lng: -42.5315 },
      siteUrl: "https://www.atacadao.com.br",
      ofertasUrl: "https://www.atacadao.com.br",
      estrategia: "imagem-ia",
      ativo: true,
    },
  ],
  "rio-de-janeiro": [
    {
      id: "zona-sul-rj",
      nome: "Zona Sul",
      cidade: "Rio de Janeiro - RJ",
      cidadeSlug: "rio-de-janeiro",
      endereco: "Copacabana / Botafogo, Rio de Janeiro - RJ",
      horarioFuncionamento: "Todos os dias, 07h às 22h",
      coordenadas: { lat: -22.9519, lng: -43.2103 },
      siteUrl: "https://www.zonasul.com.br",
      ofertasUrl: "https://www.zonasul.com.br/api/catalog_system/pub/products/search",
      estrategia: "vtex",
      ativo: true,
    },
    {
      id: "mundial-rj",
      nome: "Supermercados Mundial",
      cidade: "Rio de Janeiro - RJ",
      cidadeSlug: "rio-de-janeiro",
      endereco: "Tijuca / Botafogo, Rio de Janeiro - RJ",
      horarioFuncionamento: "Seg a Sáb, 07h30 às 22h",
      coordenadas: { lat: -22.9068, lng: -43.1729 },
      siteUrl: "https://www.supermercadosmundial.com.br",
      ofertasUrl: "https://www.supermercadosmundial.com.br/ofertas",
      estrategia: "texto-encarte",
      ativo: true,
    },
  ],
};

export function obterFontesPorCidade(
  cidade?: CidadeSlug,
  idsFiltro?: string[]
): FonteMercadoCidade[] {
  const base = cidade
    ? (MERCADOS_POR_CIDADE[cidade] ?? [])
    : Object.values(MERCADOS_POR_CIDADE).flat();

  const ativas = base.filter((m) => m.ativo);
  if (!idsFiltro || idsFiltro.length === 0) {
    return ativas;
  }

  const idsNormalizados = new Set(idsFiltro.map((id) => id.trim().toLowerCase()));
  return ativas.filter((fonte) => idsNormalizados.has(fonte.id.toLowerCase()));
}

export function listarCidadesDisponiveis(): InfoCidade[] {
  return CIDADES_SUPORTADAS;
}
