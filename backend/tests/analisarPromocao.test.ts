import { describe, it } from "node:test";
import assert from "node:assert/strict";
import type { Request, Response, NextFunction } from "express";
import { analisarPromocaoSchema } from "../src/validators/promocaoValidator";
import { analisarPromocao, montarAnalisePromocao } from "../src/controllers/promocaoController";

describe("Analisar Promoção — Validador e Controller (POST /estatisticas/analisar-promocao)", () => {
  describe("Validador (analisarPromocaoSchema)", () => {
    it("aceita payload mínimo aplicando defaults descontoAnunciado=0 e historico=[]", () => {
      const parsed = analisarPromocaoSchema.parse({ precoAtual: 19.9 });
      assert.equal(parsed.precoAtual, 19.9);
      assert.equal(parsed.descontoAnunciado, 0);
      assert.deepEqual(parsed.historico, []);
    });

    it("rejeita precoAtual <= 0, desconto fora de 0..100 e historico com preço inválido", () => {
      assert.equal(analisarPromocaoSchema.safeParse({ precoAtual: 0 }).success, false);
      assert.equal(
        analisarPromocaoSchema.safeParse({ precoAtual: 10, descontoAnunciado: 120 }).success,
        false
      );
      assert.equal(
        analisarPromocaoSchema.safeParse({
          precoAtual: 10,
          historico: [{ preco: -5, data: "2026-11-01" }],
        }).success,
        false
      );
    });
  });

  describe("Controller (montarAnalisePromocao e analisarPromocao)", () => {
    it("detecta falsa promoção ('metade do dobro') quando preço efetivo supera média histórica em > 5%", () => {
      const resultado = montarAnalisePromocao({
        precoAtual: 40,
        descontoAnunciado: 30, // efetivo = 28.00
        historico: [
          { preco: 20, data: "2026-11-01" },
          { preco: 22, data: "2026-11-10" },
        ], // média = 21.00
      });

      assert.equal(resultado.precoEfetivoAtual, 28);
      assert.equal(resultado.resumoHistorico.precoMedio, 21);
      assert.equal(resultado.falsaPromocao.suspeita, true);
      assert.equal(resultado.variacao.tendencia, "alta");
    });

    it("aprova promoção legítima abaixo da média histórica", () => {
      const resultado = montarAnalisePromocao({
        precoAtual: 20,
        descontoAnunciado: 20, // efetivo = 16.00
        historico: [
          { preco: 20, data: "2026-11-01" },
          { preco: 22, data: "2026-11-10" },
        ], // média = 21.00
      });

      assert.equal(resultado.precoEfetivoAtual, 16);
      assert.equal(resultado.falsaPromocao.suspeita, false);
      assert.equal(resultado.variacao.tendencia, "queda");
      assert.equal(resultado.variacao.abaixoDaMedia, true);
    });

    it("handler Express responde JSON 200 com o resultado estruturado", () => {
      let bodyEnviado: unknown = null;
      const req = {
        body: {
          precoAtual: 15,
          descontoAnunciado: 10,
          historico: [{ preco: 16, data: "2026-11-15" }],
        },
      } as Request;
      const res = {
        json(payload: unknown) {
          bodyEnviado = payload;
          return this;
        },
      } as unknown as Response;
      const next: NextFunction = (err?: unknown) => {
        if (err) throw err;
      };

      analisarPromocao(req, res, next);
      assert.ok(bodyEnviado && typeof bodyEnviado === "object");
      assert.equal((bodyEnviado as { precoEfetivoAtual: number }).precoEfetivoAtual, 13.5);
    });
  });
});
