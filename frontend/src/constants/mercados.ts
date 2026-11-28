import type { Coordenadas } from "../types/produto";

export const CATEGORIAS = [
  "Hortifruti",
  "Açougue e Frios",
  "Padaria",
  "Laticínios",
  "Mercearia",
  "Bebidas",
  "Limpeza",
  "Higiene",
] as const;

export const CIDADES = ["Niterói - RJ", "Nova Friburgo - RJ"] as const;
export type CidadeDisponivel = (typeof CIDADES)[number];

export const COORDENADAS_POR_CIDADE: Record<CidadeDisponivel, Coordenadas> = {
  "Niterói - RJ": { lat: -22.8833, lng: -43.1036 },
  "Nova Friburgo - RJ": { lat: -22.2888, lng: -42.5341 },
};

export const MERCADOS_POR_CIDADE: Record<CidadeDisponivel, Record<string, Coordenadas>> = {
  "Niterói - RJ": {
    Prezunic: { lat: -22.9045, lng: -43.1121 },
    Hortifruti: { lat: -22.9078, lng: -43.1092 },
    "Supermercados Guanabara": { lat: -22.8819, lng: -43.1049 },
  },
  "Nova Friburgo - RJ": {
    "Supermercado Serra Azul": { lat: -22.2865, lng: -42.5322 },
    "Rede Supermarket": { lat: -22.2827, lng: -42.5331 },
    Atacadão: { lat: -22.2641, lng: -42.5315 },
  },
};

export const COORDENADAS_MERCADOS: Record<string, Coordenadas> = Object.assign(
  {},
  ...Object.values(MERCADOS_POR_CIDADE)
);

export const MERCADOS = Object.keys(COORDENADAS_MERCADOS);

export const COORDENADAS_PADRAO: Coordenadas = COORDENADAS_POR_CIDADE["Niterói - RJ"];

export function buscarCoordenadaMercado(nome: string): Coordenadas | undefined {
  return COORDENADAS_MERCADOS[nome];
}
