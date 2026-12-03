import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  autoDiscoverContextFiles,
  extractFileBlocks,
  parseCheckerVerdict,
} from "./mf-agent-team.mjs";

describe("mf-agent-team v3 — Testes unitários do orquestrador local", () => {
  it("parseCheckerVerdict interpreta bloco JSON estruturado corretamente", () => {
    const raw = [
      "Análise concluída.",
      "```json",
      JSON.stringify({
        status: "APROVADO",
        score: 9.2,
        routeTo: "mf-lead",
        criticalFailures: [],
        fixes: [],
      }),
      "```",
    ].join("\n");

    const v = parseCheckerVerdict(raw);
    assert.equal(v.status, "APROVADO");
    assert.equal(v.score, 9.2);
    assert.equal(v.parsedVia, "json");
  });

  it("parseCheckerVerdict força REPROVADO se houver falha crítica ou nota < 8 mesmo dizendo APROVADO", () => {
    const raw = "```json\n{\"status\":\"APROVADO\",\"score\":7.5,\"routeTo\":\"mf-builder\",\"criticalFailures\":[\"Faltou Zod\"],\"fixes\":[]}\n```";
    const v = parseCheckerVerdict(raw);
    assert.equal(v.status, "REPROVADO");
    assert.equal(v.routeTo, "mf-builder");
  });

  it("parseCheckerVerdict faz fallback resiliente em texto livre de modelos 9B", () => {
    const v = parseCheckerVerdict("Status: APROVADO\nNota: 8,5/10\nTudo certo.");
    assert.equal(v.status, "APROVADO");
    assert.equal(v.score, 8.5);
    assert.equal(v.parsedVia, "regex-fallback");
  });

  it("extractFileBlocks extrai múltiplos arquivos do formato <<<FILE:...>>>", () => {
    const out = [
      "<<<FILE: backend/src/a.ts>>>",
      "export const a = 1;",
      "<<<END_FILE>>>",
      "<<<FILE: backend/tests/a.test.ts>>>",
      "console.log(1);",
      "<<<END_FILE>>>",
    ].join("\n");

    const blocks = extractFileBlocks(out);
    assert.equal(blocks.length, 2);
    assert.equal(blocks[0].relPath, "backend/src/a.ts");
    assert.match(blocks[0].content, /export const a = 1;/);
    assert.equal(blocks[1].relPath, "backend/tests/a.test.ts");
  });

  it("autoDiscoverContextFiles encontra arquivos relevantes no backend e frontend", () => {
    const backendFiles = autoDiscoverContextFiles("auditar promocao e historico de precos", "backend");
    assert.ok(backendFiles.some((f) => f.includes("promocao") || f.includes("historicoPrecos")));

    const frontendFiles = autoDiscoverContextFiles("filtro de cidade e ofertas", "frontend");
    assert.ok(frontendFiles.some((f) => f.includes("seletorCidade") || f.includes("filtrosOfertas")));
  });
});
