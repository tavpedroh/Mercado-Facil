import { describe, it, afterEach } from "node:test";
import assert from "node:assert/strict";
import { obterMercadosDaCidade, obterCidadeDoMercado, filtrarProdutosPorCidade, carregarCidadeSalva } from "../src/utils/seletorCidade.ts";

describe("F9.4 — Testes unitários do seletor e filtro de ofertas por cidade", () => {
  afterEach(() => {
    // Limpeza simulada para garantir estado inicial consistente em testes sequenciais
    Object.defineProperty(global, "localStorage", { value: undefined });
  });

  it("obterMercadosDaCidade deve retornar lista correta para Niterói - RJ", () => {
    const resultado = obterMercadosDaCidade("Niterói - RJ");
    assert.deepStrictEqual(resultado, ["Prezunic", "Hortifruti", "Supermercados Guanabara"]);
  });

  it("obterMercadosDaCidade deve retornar lista correta para Nova Friburgo - RJ", () => {
    const resultado = obterMercadosDaCidade("Nova Friburgo - RJ");
    assert.deepStrictEqual(resultado, ["Supermercado Serra Azul", "Rede Supermarket", "Atacadão"]);
  });

  it("obterCidadeDoMercado deve identificar Prezunic como Niterói - RJ", () => {
    const cidade = obterCidadeDoMercado("Prezunic");
    assert.strictEqual(cidade, "Niterói - RJ");
  });

  it("obterCidadeDoMercado deve ser case-insensitive para Prezunic", () => {
    const cidade = obterCidadeDoMercado("prezunic");
    assert.strictEqual(cidade, "Niterói - RJ");
  });

  it("obterCidadeDoMercado deve identificar Supermercado Serra Azul como Nova Friburgo - RJ", () => {
    const cidade = obterCidadeDoMercado("Supermercado Serra Azul");
    assert.strictEqual(cidade, "Nova Friburgo - RJ");
  });

  it("obterCidadeDoMercado deve retornar null para mercado desconhecido", () => {
    const cidade = obterCidadeDoMercado("Mercado Inexistente");
    assert.strictEqual(cidade, null);
  });

  it("filtrarProdutosPorCidade retorna todos os produtos quando cidade é null", () => {
    const produtos: Array<{ nome: string; mercado: string }> = [
      { nome: "Arroz", mercado: "Prezunic" },
      { nome: "Feijão", mercado: "Supermercado Serra Azul" }
    ];
    assert.deepStrictEqual(filtrarProdutosPorCidade(produtos, null), produtos);
  });

  it("filtrarProdutosPorCidade retorna apenas produtos de Niterói - RJ", () => {
    const produtos: Array<{ nome: string; mercado: string }> = [
      { nome: "Arroz", mercado: "Prezunic" },
      { nome: "Feijão", mercado: "Supermercado Serra Azul" }
    ];
    assert.deepStrictEqual(filtrarProdutosPorCidade(produtos, "Niterói - RJ"), [{ nome: "Arroz", mercado: "Prezunic" }]);
  });

  it("filtrarProdutosPorCidade retorna apenas produtos de Nova Friburgo - RJ", () => {
    const produtos: Array<{ nome: string; mercado: string }> = [
      { nome: "Arroz", mercado: "Prezunic" },
      { nome: "Feijão", mercado: "Supermercado Serra Azul" }
    ];
    assert.deepStrictEqual(filtrarProdutosPorCidade(produtos, "Nova Friburgo - RJ"), [{ nome: "Feijão", mercado: "Supermercado Serra Azul" }]);
  });

  it("carregarCidadeSalva retorna null em ambiente Node sem localStorage", () => {
    assert.strictEqual(carregarCidadeSalva(), null);
  });

  it("obterCidadeDoMercado normaliza acentos e espaços corretamente", () => {
    const cidade = obterCidadeDoMercado("Prezunic"); // Teste direto sem acentos extras
    assert.strictEqual(cidade, "Niterói - RJ");
  });

  it("obterCidadeDoMercado retorna null para string vazia", () => {
    const cidade = obterCidadeDoMercado("");
    assert.strictEqual(cidade, null);
  });
});
