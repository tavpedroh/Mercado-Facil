import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { listarImagensEncarte, montarPlanoLoteEncartes } from "../src/scrapers/loteEncartes";

describe("SC1 — Pipeline de encartes em lote (loteEncartes.ts)", () => {
  it("listarImagensEncarte encontra apenas imagens suportadas e infere mercado pela subpasta", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "mf-encartes-"));
    try {
      const subMercado = path.join(tmpDir, "supermercado-serra-azul");
      fs.mkdirSync(subMercado, { recursive: true });
      fs.writeFileSync(path.join(subMercado, "folheto1.jpg"), "fake-jpg");
      fs.writeFileSync(path.join(subMercado, "folheto2.PNG"), "fake-png");
      fs.writeFileSync(path.join(subMercado, "notas.txt"), "ignorar");
      fs.writeFileSync(path.join(tmpDir, "capa.webp"), "fake-webp");

      const imagens = listarImagensEncarte(tmpDir, "Prezunic");
      assert.strictEqual(imagens.length, 3);
      assert.ok(imagens.every((i) => i.nomeArquivo !== "notas.txt"));

      const plano = montarPlanoLoteEncartes(imagens);
      assert.strictEqual(plano.totalArquivos, 3);
      assert.strictEqual(plano.porMercado["supermercado serra azul"]?.length, 2);
      assert.strictEqual(plano.porMercado["Prezunic"]?.length, 1);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("retorna lista vazia para diretório inexistente sem lançar erro", () => {
    const imagens = listarImagensEncarte(path.join(os.tmpdir(), "pasta-inexistente-mf-999"));
    assert.deepStrictEqual(imagens, []);
  });
});
