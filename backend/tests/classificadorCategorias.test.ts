import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  CATEGORIAS_SUPERMERCADO,
  classificarCategoriaProduto,
} from "../src/scrapers/parsers/classificadorCategorias";

describe("F8.2 — Classificador de categorias de supermercado", () => {
  it("expõe as 8 categorias padrão de supermercado", () => {
    assert.strictEqual(CATEGORIAS_SUPERMERCADO.length, 8);
    assert.ok(CATEGORIAS_SUPERMERCADO.includes("Hortifruti"));
    assert.ok(CATEGORIAS_SUPERMERCADO.includes("Padaria"));
    assert.ok(CATEGORIAS_SUPERMERCADO.includes("Açougue e Frios"));
    assert.ok(CATEGORIAS_SUPERMERCADO.includes("Laticínios"));
    assert.ok(CATEGORIAS_SUPERMERCADO.includes("Mercearia"));
  });

  it("corrige os casos críticos reportados (Banana D'Água, Água Sanitária e Detergente)", () => {
    assert.strictEqual(classificarCategoriaProduto("Banana D'Água"), "Hortifruti");
    assert.strictEqual(classificarCategoriaProduto("Banana D'água kg"), "Hortifruti");
    assert.strictEqual(classificarCategoriaProduto("Água Sanitária 2L"), "Limpeza");
    assert.strictEqual(classificarCategoriaProduto("Detergente Líquido Ypê 500ml"), "Limpeza");
    assert.strictEqual(
      classificarCategoriaProduto("Detergente Neutro", "Alimentos"),
      "Limpeza"
    );
  });

  it("classifica corretamente todas as demais seções de supermercado", () => {
    assert.strictEqual(classificarCategoriaProduto("Maçã Fuji kg"), "Hortifruti");
    assert.strictEqual(classificarCategoriaProduto("Alcatra Bovina kg"), "Açougue e Frios");
    assert.strictEqual(classificarCategoriaProduto("Pão Francês kg"), "Padaria");
    assert.strictEqual(classificarCategoriaProduto("Croissant Integral"), "Padaria");
    assert.strictEqual(classificarCategoriaProduto("Leite Integral UHT 1L"), "Laticínios");
    assert.strictEqual(classificarCategoriaProduto("Água Mineral Minalba 1,5L"), "Bebidas");
    assert.strictEqual(classificarCategoriaProduto("Refrigerante Coca-Cola 2L"), "Bebidas");
    assert.strictEqual(classificarCategoriaProduto("Sabonete Líquido 250ml"), "Higiene");
    assert.strictEqual(classificarCategoriaProduto("Arroz Tipo 1 5kg"), "Mercearia");
    assert.strictEqual(classificarCategoriaProduto(""), "Mercearia");
  });
});
