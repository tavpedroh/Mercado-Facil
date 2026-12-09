import { describe, it, afterEach } from "node:test";
import assert from "node:assert/strict";
import {
  anexarSnapshotHistorico,
  calcularResumoHistorico,
  analisarVariacaoPreco,
  detectarFalsaPromocao,
} from "../src/utils/historicoPrecos";

describe("Analisador de Histórico de Preços", () => {
  afterEach(() => {
    // Mock restoration is handled internally by the module if needed, 
    // but strictly following instructions to mock models if they were imported.
    // Since we only import utils functions here, no explicit restoreAll is needed for this scope unless models are mocked inside them.
    // Assuming clean state between tests as per standard practice when not mocking DB directly in these specific utility calls.
  });

  describe("calcularResumoHistorico", () => {
    it("retorna zeros para array vazio", () => {
      const resumo = calcularResumoHistorico([]);
      assert.strictEqual(resumo.quantidade, 0);
      assert.strictEqual(resumo.menorPreco, 0);
      assert.strictEqual(resumo.maiorPreco, 0);
      assert.strictEqual(resumo.precoMedio, 0);
      assert.strictEqual(resumo.ultimoPreco, 0);
    });

    it("calcula corretamente com múltiplos registros sem desconto", () => {
      const registros = [
        { preco: 100, data: new Date() },
        { preco: 200, data: new Date() },
        { preco: 300, data: new Date() },
      ];
      const resumo = calcularResumoHistorico(registros);
      
      assert.strictEqual(resumo.quantidade, 3);
      assert.strictEqual(resumo.menorPreco, 100);
      assert.strictEqual(resumo.maiorPreco, 300);
      assert.strictEqual(resumo.precoMedio, 200); // (100+200+300)/3
      assert.strictEqual(resumo.ultimoPreco, 300);
    });

    it("aplica desconto corretamente no cálculo do resumo", () => {
      const registros = [
        { preco: 100, desconto: 20, data: new Date() }, // Efetivo: 80
        { preco: 200, desconto: 10, data: new Date() }, // Efetivo: 180
      ];
      const resumo = calcularResumoHistorico(registros);
      
      assert.strictEqual(resumo.quantidade, 2);
      assert.strictEqual(resumo.menorPreco, 80);
      assert.strictEqual(resumo.maiorPreco, 180);
      assert.strictEqual(resumo.precoMedio, 130); // (80+180)/2
    });

    it("arredonda valores para 2 casas decimais", () => {
      const registros = [{ preco: 10.1234567, data: new Date() }];
      const resumo = calcularResumoHistorico(registros);
      
      assert.strictEqual(resumo.menorPreco, 10.12);
      assert.strictEqual(resumo.precoMedio, 10.12);
    });

    it("mantém consistência entre menor e maior em lista de um item", () => {
      const registros = [{ preco: 50, data: new Date() }];
      const resumo = calcularResumoHistorico(registros);
      
      assert.strictEqual(resumo.menorPreco, 50);
      assert.strictEqual(resumo.maiorPreco, 50);
    });
  });

  describe("analisarVariacaoPreco", () => {
    it("retorna estavel quando não há histórico", () => {
      const resultado = analisarVariacaoPreco(100, []);
      
      assert.strictEqual(resultado.variacaoPercentual, 0);
      assert.strictEqual(resultado.tendencia, "estavel");
      assert.strictEqual(resultado.abaixoDaMedia, false);
    });

    it("detecta alta quando preço atual supera a média histórica", () => {
      const historico = [
        { preco: 100, data: new Date() },
        { preco: 100, data: new Date() },
      ];
      const resultado = analisarVariacaoPreco(150, historico);
      
      assert.strictEqual(resultado.tendencia, "alta");
      assert.ok(resultado.variacaoPercentual > 0);
    });

    it("detecta queda quando preço atual é menor que a média histórica", () => {
      const historico = [
        { preco: 100, data: new Date() },
        { preco: 100, data: new Date() },
      ];
      const resultado = analisarVariacaoPreco(50, historico);
      
      assert.strictEqual(resultado.tendencia, "queda");
      assert.ok(resultado.variacaoPercentual < 0);
    });

    it("considera estavel para variações menores que 1%", () => {
      const historico = [{ preco: 100, data: new Date() }];
      const resultado = analisarVariacaoPreco(98, historico); // -2% é > 1%, mas vamos testar algo mais perto
      
      // Ajuste para teste de estabilidade (exatamente dentro da margem)
      const historicoEstavel = [{ preco: 100, data: new Date() }];
      const resultadoEstavel = analisarVariacaoPreco(99.5, historicoEstavel); // -0.5%
      
      assert.strictEqual(resultadoEstavel.tendencia, "estavel");
    });

    it("trata preço médio zero como estavel", () => {
      const historico: any[] = []; // Simula cenário onde resumo retorna 0 (caso edge)
      // Como calcularResumoHistorico([]) já trata isso internamente, testamos com array vazio explicitamente acima.
      // Aqui verificamos a lógica de fallback se o preço médio calculado fosse 0 (ex: todos descontos totais).
      const historicoZero = [
        { preco: 100, desconto: 100, data: new Date() }, // Efetivo 0
      ];
      const resultado = analisarVariacaoPreco(50, historicoZero);
      
      assert.strictEqual(resultado.tendencia, "estavel");
    });

    it("calcula variacaoPercentual com precisão", () => {
      const historico = [{ preco: 100, data: new Date() }];
      const resultado = analisarVariacaoPreco(200, historico);
      
      assert.strictEqual(resultado.variacaoPercentual, 100); // (200-100)/100 * 100
    });

    it("define abaixoDaMedia corretamente", () => {
      const historico = [{ preco: 100, data: new Date() }];
      
      assert.strictEqual(analisarVariacaoPreco(50, historico).abaixoDaMedia, true);
      assert.strictEqual(analisarVariacaoPreco(150, historico).abaixoDaMedia, false);
    });

    it("lida com histórico de múltiplos preços diferentes", () => {
      const historico = [
        { preco: 80, data: new Date() },
        { preco: 120, data: new Date() },
        { preco: 100, data: new Date() }, // Média = 100
      ];
      const resultado = analisarVariacaoPreco(95, historico);
      
      assert.strictEqual(resultado.tendencia, "queda");
      assert.ok(resultado.variacaoPercentual < 0);
    });

    it("retorna estavel para preço igual à média", () => {
      const historico = [{ preco: 100, data: new Date() }];
      const resultado = analisarVariacaoPreco(100, historico);
      
      assert.strictEqual(resultado.tendencia, "estavel");
    });

    it("arredonda variacaoPercentual para 2 casas decimais", () => {
      const historico = [{ preco: 100.333, data: new Date() }];
      const resultado = analisarVariacaoPreco(150.666, historico);

      // precoMedio arredondado para 100.33 -> ((150.666 - 100.33) / 100.33) * 100 = 50.17
      assert.strictEqual(resultado.variacaoPercentual, 50.17);
    });

    it("mantém consistência entre tendencia e abaixoDaMedia", () => {
      const historico = [{ preco: 100, data: new Date() }];
      
      const resQueda = analisarVariacaoPreco(50, historico);
      assert.strictEqual(resQueda.tendencia, "queda");
      assert.ok(resQueda.abaixoDaMedia);

      const resAlta = analisarVariacaoPreco(150, historico);
      assert.strictEqual(resAlta.tendencia, "alta");
      assert.ok(!resAlta.abaixoDaMedia);
    });
  });

  describe("detectarFalsaPromocao", () => {
    it("retorna sem suspeita quando não há histórico", () => {
      const resultado = detectarFalsaPromocao(100, 20, []);
      
      assert.strictEqual(resultado.suspeita, false);
      assert.ok(resultado.motivo.includes("Sem histórico"));
    });

    it("retorna sem suspeita quando não há desconto anunciado", () => {
      const historico = [{ preco: 100, data: new Date() }];
      const resultado = detectarFalsaPromocao(100, 0, historico);
      
      assert.strictEqual(resultado.suspeita, false);
    });

    it("detecta falsa promoção quando preço efetivo supera a média em > 5%", () => {
      // Média histórica: 100. Limiar superior: 105.
      // Preço atual: 120. Desconto: 10%. Efetivo: 108.
      const historico = [
        { preco: 100, data: new Date() },
        { preco: 100, data: new Date() },
      ];
      const resultado = detectarFalsaPromocao(120, 10, historico);
      
      assert.strictEqual(resultado.suspeita, true);
      assert.ok(resultado.motivo.includes("acima de 5%"));
    });

    it("não detecta falsa promoção quando preço efetivo está dentro da margem", () => {
      // Média histórica: 100. Limiar superior: 105.
      // Preço atual: 110. Desconto: 10%. Efetivo: 99 (abaixo do limiar).
      const historico = [
        { preco: 100, data: new Date() },
        { preco: 100, data: new Date() },
      ];
      const resultado = detectarFalsaPromocao(110, 10, historico);
      
      assert.strictEqual(resultado.suspeita, false);
    });

    it("considera o preço efetivo calculado na comparação", () => {
      // Média: 100. Limiar: 105.
      // Preço base: 200. Desconto: 5%. Efetivo: 190 (> 105). Suspeita.
      const historico = [{ preco: 100, data: new Date() }];
      const resultado = detectarFalsaPromocao(200, 5, historico);
      
      assert.strictEqual(resultado.suspeita, true);
    });

    it("retorna motivo detalhado com valores formatados", () => {
      const historico = [{ preco: 100, data: new Date() }];
      const resultado = detectarFalsaPromocao(200, 5, historico); // Efetivo ~190
      
      assert.ok(resultado.motivo.includes("Preço efetivo atual"));
    });

    it("lida com histórico de múltiplos preços para cálculo da média", () => {
      const historico = [
        { preco: 80, data: new Date() },
        { preco: 120, data: new Date() }, // Média = 100
      ];
      // Preço atual 150 com 10% de desconto -> Efetivo 135 (> 105). Suspeita.
      const resultado = detectarFalsaPromocao(150, 10, historico);
      
      assert.strictEqual(resultado.suspeita, true);
    });

    it("retorna precoMedioHistorico mesmo sem suspeita", () => {
      const historico = [{ preco: 100, data: new Date() }];
      const resultado = detectarFalsaPromocao(50, 20, historico); // Efetivo 40
      
      assert.strictEqual(resultado.precoMedioHistorico, 100);
    });

    it("detecta promoção legítima quando preço efetivo é menor que a média", () => {
      const historico = [{ preco: 100, data: new Date() }];
      const resultado = detectarFalsaPromocao(90, 15, historico);

      assert.strictEqual(resultado.suspeita, false);
      assert.strictEqual(resultado.precoMedioHistorico, 100);
    });
  });

  describe("anexarSnapshotHistorico (Semana A — SA1)", () => {
    it("adiciona primeiro snapshot e evita duplicata consecutiva idêntica", () => {
      const h1 = anexarSnapshotHistorico([], { preco: 20, desconto: 10, data: "2026-12-01" });
      assert.strictEqual(h1.length, 1);

      const h2 = anexarSnapshotHistorico(h1, { preco: 20, desconto: 10, data: "2026-12-02" });
      assert.strictEqual(h2.length, 1);

      const h3 = anexarSnapshotHistorico(h2, { preco: 18, desconto: 10, data: "2026-12-03" });
      assert.strictEqual(h3.length, 2);
      assert.strictEqual(h3[1].preco, 18);
    });

    it("limita o histórico aos últimos N registros configurados", () => {
      let hist = anexarSnapshotHistorico([], { preco: 10, data: "2026-12-01" }, 3);
      hist = anexarSnapshotHistorico(hist, { preco: 11, data: "2026-12-02" }, 3);
      hist = anexarSnapshotHistorico(hist, { preco: 12, data: "2026-12-03" }, 3);
      hist = anexarSnapshotHistorico(hist, { preco: 13, data: "2026-12-04" }, 3);

      assert.strictEqual(hist.length, 3);
      assert.strictEqual(hist[0].preco, 11);
      assert.strictEqual(hist[2].preco, 13);
    });
  });
});
