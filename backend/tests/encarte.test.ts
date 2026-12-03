import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { extrairEncarteSchema } from "../src/validators/produtoValidator";
import { decodificarDataUrlImagem } from "../src/controllers/encarteController";

describe("UX11 — Validador e decodificador de imagem de encarte (POST /produtos/extrair-encarte)", () => {
  const samplePngBase64 =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

  it("extrairEncarteSchema aceita mercado e data URL base64 válida", () => {
    const parsed = extrairEncarteSchema.parse({
      mercado: "Prezunic",
      imagemBase64: samplePngBase64,
    });
    assert.equal(parsed.mercado, "Prezunic");
  });

  it("extrairEncarteSchema rejeita payload sem imagem base64 válida", () => {
    assert.equal(
      extrairEncarteSchema.safeParse({ mercado: "Prezunic", imagemBase64: "https://site.com/a.png" }).success,
      false
    );
    assert.equal(
      extrairEncarteSchema.safeParse({ mercado: "A", imagemBase64: samplePngBase64 }).success,
      false
    );
  });

  it("decodificarDataUrlImagem converte data URL em Buffer e normaliza mimeType", () => {
    const { buffer, mimeType } = decodificarDataUrlImagem(samplePngBase64);
    assert.equal(mimeType, "image/png");
    assert.ok(buffer.length > 0);
  });
});
