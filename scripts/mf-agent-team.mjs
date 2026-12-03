#!/usr/bin/env node
/**
 * Executor do Grafo Multiagente v3 — Mercado Fácil (100% gratuito e local)
 *
 * Melhorias v3:
 *   - Auto-descoberta inteligente de arquivos relevantes (sem precisar passar --files manualmente)
 *   - Contrato JSON estruturado + parser resiliente para mf-checker (modelos 9B locais)
 *   - Modo --apply seguro com backup + rollback automático e proteção contra path traversal
 *   - Relatório completo de cada execução salvo em .agents/mercadofacil/reports/<timestamp>.md
 *   - Suíte própria de testes em scripts/mf-agent-team.test.mjs
 *
 * Comandos:
 *   node scripts/mf-agent-team.mjs status
 *   node scripts/mf-agent-team.mjs run "Sua tarefa" [--layer backend|frontend|all] [--files a,b] [--apply] [--yes]
 *   node scripts/mf-agent-team.mjs audit "Auditar X" [--files a,b]
 *   node scripts/mf-agent-team.mjs weekly
 */

import fs from "node:fs";
import path from "node:path";
import readline from "node:readline/promises";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");
const AGENTS_DIR = path.join(ROOT_DIR, ".agents");
const SKILLS_DIR = path.join(AGENTS_DIR, "skills");
const STATE_DIR = path.join(AGENTS_DIR, "mercadofacil");
const REPORTS_DIR = path.join(STATE_DIR, "reports");
const MEMORY_PATH = path.join(STATE_DIR, "team-memory.md");
const RUNS_PATH = path.join(STATE_DIR, "runs.jsonl");
const MAX_QUALITY_ROUNDS = 2;

const CHECKER_JSON_CONTRACT = `
IMPORTANTE (Contrato de Saída Estruturado v2):
Finalize sua resposta com um bloco JSON válido delimitado por \`\`\`json ... \`\`\` contendo exatamente:
{
  "status": "APROVADO" | "REPROVADO",
  "score": 0..10,
  "routeTo": "mf-builder" | "mf-planner" | "mf-lead",
  "criticalFailures": ["..."],
  "fixes": [{ "file": "caminho", "issue": "problema", "fix": "correção exata" }]
}`.trim();

const BUILDER_APPLY_CONTRACT = `
IMPORTANTE (Modo --apply v2):
Para cada arquivo a criar ou atualizar, emita exatamente neste formato:
<<<FILE: caminho/relativo/do/arquivo.ts>>>
conteúdo completo do arquivo
<<<END_FILE>>>
Nunca saia da lista de arquivos definida pelo mf-planner.`.trim();

function readSkillPrompt(agentName) {
  const skillPath = path.join(SKILLS_DIR, agentName, "SKILL.md");
  if (!fs.existsSync(skillPath)) throw new Error(`Skill não encontrada: ${skillPath}`);
  return fs.readFileSync(skillPath, "utf-8");
}

function readTeamMemory() {
  return fs.existsSync(MEMORY_PATH) ? fs.readFileSync(MEMORY_PATH, "utf-8") : "(sem team-memory.md)";
}

function readRuns() {
  if (!fs.existsSync(RUNS_PATH)) return [];
  return fs
    .readFileSync(RUNS_PATH, "utf-8")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      try {
        return JSON.parse(l);
      } catch {
        return null;
      }
    })
    .filter(Boolean);
}

function appendRun(entry) {
  fs.mkdirSync(STATE_DIR, { recursive: true });
  fs.appendFileSync(RUNS_PATH, `${JSON.stringify(entry)}\n`, "utf-8");
}

function saveMarkdownReport(reportData) {
  fs.mkdirSync(REPORTS_DIR, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const reportPath = path.join(REPORTS_DIR, `run-${stamp}.md`);
  const md = [
    `# Relatório de Execução — Time Mercado Fácil (v2)`,
    ``,
    `- **Data:** ${reportData.timestamp}`,
    `- **Modo:** \`${reportData.mode}\` | **Camada:** \`${reportData.layer}\` | **Apply:** \`${reportData.apply}\``,
    `- **Modelo Local:** \`${reportData.model}\``,
    `- **Tarefa:** ${reportData.task}`,
    `- **Veredito Checker:** \`${reportData.verdict.status}\` (**${reportData.verdict.score ?? "N/A"}/10**) em **${reportData.rounds}/${MAX_QUALITY_ROUNDS}** rodada(s)`,
    `- **TestTools:** ${reportData.validationPassed ? "PASSOU" : "FALHOU"}`,
    `- **Arquivos Aplicados:** ${reportData.appliedFiles.length ? reportData.appliedFiles.join(", ") : "(nenhum)"}`,
    `- **Rollback Executado:** ${reportData.rolledBack ? "SIM" : "NÃO"}`,
    ``,
    `## [mf-auditor]`,
    reportData.auditorOut || "(não executado)",
    ``,
    `## [mf-planner]`,
    reportData.plannerOut || "(não executado)",
    ``,
    `## [mf-builder] (última rodada)`,
    reportData.builderOut || "(não executado)",
    ``,
    `## [TestTools]`,
    reportData.validationSummary || "(não executado)",
    ``,
    `## [mf-checker] (última rodada)`,
    reportData.checkerOut || "(não executado)",
    ``,
  ].join("\n");
  fs.writeFileSync(reportPath, md, "utf-8");
  return reportPath;
}

export function extractFileBlocks(builderOutput) {
  const blocks = [];
  const regex = /<<<FILE:\s*([^\r\n>]+?)>>>\r?\n([\s\S]*?)<<<END_FILE>>>/g;
  let match;
  while ((match = regex.exec(builderOutput)) !== null) {
    const relPath = match[1].trim().replace(/\\/g, "/");
    const content = match[2];
    blocks.push({ relPath, content });
  }
  return blocks;
}

function applyFileBlocksSafely(blocks) {
  const backups = [];
  const applied = [];
  for (const { relPath, content } of blocks) {
    const absPath = path.resolve(ROOT_DIR, relPath);
    if (!absPath.startsWith(ROOT_DIR + path.sep)) {
      throw new Error(`Bloqueado por segurança (fora do workspace): ${relPath}`);
    }
    const existed = fs.existsSync(absPath);
    const prevContent = existed ? fs.readFileSync(absPath, "utf-8") : null;
    backups.push({ absPath, relPath, existed, prevContent });
    fs.mkdirSync(path.dirname(absPath), { recursive: true });
    fs.writeFileSync(absPath, content, "utf-8");
    applied.push(relPath);
  }
  return { applied, backups };
}

function rollbackBackups(backups) {
  for (const b of backups.reverse()) {
    if (b.existed) {
      fs.writeFileSync(b.absPath, b.prevContent, "utf-8");
    } else if (fs.existsSync(b.absPath)) {
      fs.unlinkSync(b.absPath);
    }
  }
}

export function parseCheckerVerdict(checkerOutput) {
  // 1. Tenta extrair JSON estruturado (bloco ```json ... ``` ou objeto bruto)
  const jsonBlock = checkerOutput.match(/```json\s*([\s\S]*?)```/i);
  const candidate = jsonBlock ? jsonBlock[1].trim() : null;
  if (candidate) {
    try {
      const parsed = JSON.parse(candidate);
      const score = typeof parsed.score === "number" ? parsed.score : null;
      const critical = Array.isArray(parsed.criticalFailures) ? parsed.criticalFailures.filter(Boolean) : [];
      const rawStatus = String(parsed.status || "").toUpperCase();
      const status =
        rawStatus === "APROVADO" && (score === null || score >= 8) && critical.length === 0
          ? "APROVADO"
          : "REPROVADO";
      const routeTo = ["mf-builder", "mf-planner", "mf-lead"].includes(parsed.routeTo)
        ? parsed.routeTo
        : "mf-builder";
      return { status, score, routeTo, criticalFailures: critical, fixes: parsed.fixes || [], parsedVia: "json" };
    } catch {
      // fallback para parser textual abaixo
    }
  }

  // 2. Fallback resiliente para texto livre
  const approved = /\bAPROVADO\b/i.test(checkerOutput) && !/\bREPROVADO\b/i.test(checkerOutput);
  const scoreMatch = checkerOutput.match(/(\d+(?:[.,]\d+)?)\s*\/\s*10/);
  const score = scoreMatch ? Number(scoreMatch[1].replace(",", ".")) : null;
  const routeToPlanner = /mf-planner/i.test(checkerOutput) && !/mf-builder/i.test(checkerOutput);
  return {
    status: approved && (score === null || score >= 8) ? "APROVADO" : "REPROVADO",
    score,
    routeTo: routeToPlanner ? "mf-planner" : "mf-builder",
    criticalFailures: [],
    fixes: [],
    parsedVia: "regex-fallback",
  };
}

async function probeLocalEndpoint(baseUrl) {
  const clean = baseUrl.replace(/\/+$/, "");
  const modelsUrl = clean.endsWith("/v1") ? `${clean}/models` : `${clean}/v1/models`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);
  try {
    const res = await fetch(modelsUrl, { signal: controller.signal });
    if (!res.ok) return null;
    const data = await res.json().catch(() => ({}));
    const modelId = process.env.LLAMA_MODEL || data?.data?.[0]?.id || "local-model";
    const chatUrl = clean.endsWith("/v1") ? `${clean}/chat/completions` : `${clean}/v1/chat/completions`;
    return { baseUrl: clean, chatUrl, modelId };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function discoverLocalAI() {
  const candidates = [
    process.env.LLAMA_SERVER_URL,
    "http://127.0.0.1:8080",
    "http://127.0.0.1:1234",
    "http://127.0.0.1:11434/v1",
  ].filter(Boolean);

  for (const url of candidates) {
    const found = await probeLocalEndpoint(url);
    if (found) return found;
  }
  return null;
}

async function callLocalAgent(endpoint, agentName, userContent, temperature = 0.2, maxTokens = 1400) {
  const systemPrompt = readSkillPrompt(agentName);
  const headers = { "Content-Type": "application/json" };
  if (process.env.LLAMA_API_KEY) {
    headers.Authorization = `Bearer ${process.env.LLAMA_API_KEY}`;
  }

  const res = await fetch(endpoint.chatUrl, {
    method: "POST",
    headers,
    body: JSON.stringify({
      model: endpoint.modelId,
      temperature,
      max_tokens: maxTokens,
      chat_template_kwargs: { enable_thinking: false },
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userContent },
      ],
    }),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Falha ao chamar ${agentName} (${res.status}): ${body.slice(0, 300)}`);
  }

  const json = await res.json();
  return json?.choices?.[0]?.message?.content?.trim() || "";
}

function listSourceFiles(dir, acc = []) {
  if (!fs.existsSync(dir)) return acc;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === "dist" || entry.name === "dist-tests") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) listSourceFiles(full, acc);
    else if (/\.(ts|tsx|mjs|js)$/.test(entry.name)) {
      acc.push(path.relative(ROOT_DIR, full).replace(/\\/g, "/"));
    }
  }
  return acc;
}

export function autoDiscoverContextFiles(task, layer = "backend", maxFiles = 5) {
  const roots =
    layer === "frontend"
      ? [path.join(ROOT_DIR, "frontend", "src")]
      : layer === "all"
      ? [path.join(ROOT_DIR, "backend", "src"), path.join(ROOT_DIR, "frontend", "src")]
      : [path.join(ROOT_DIR, "backend", "src")];

  const allFiles = roots.flatMap((r) => listSourceFiles(r));
  const tokens = task
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 3);

  const scored = allFiles
    .map((rel) => {
      const norm = rel.toLowerCase();
      let score = 0;
      for (const tok of tokens) {
        if (norm.includes(tok)) score += 3;
      }
      if (norm.endsWith("server.ts")) score += 1;
      return { rel, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, maxFiles)
    .map((x) => x.rel);

  return scored.length > 0 ? scored : allFiles.slice(0, Math.min(3, allFiles.length));
}

function readContextFiles(fileList) {
  if (!fileList || fileList.length === 0) return "(nenhum arquivo específico passado via --files)";
  return fileList
    .map((rel) => {
      const full = path.resolve(ROOT_DIR, rel);
      if (!fs.existsSync(full)) return `### ${rel}\n(arquivo não encontrado)`;
      const content = fs.readFileSync(full, "utf-8");
      const trimmed = content.length > 6000 ? `${content.slice(0, 6000)}\n...[truncado]` : content;
      return `### ${rel}\n\`\`\`\n${trimmed}\n\`\`\``;
    })
    .join("\n\n");
}

function runValidationCommands(layer) {
  const npmBin = process.platform === "win32" ? "npm.cmd" : "npm";
  const cmds =
    layer === "frontend"
      ? [`${npmBin} --prefix frontend run test`, `${npmBin} --prefix frontend run build`, `${npmBin} --prefix frontend run lint`]
      : layer === "all"
      ? [`${npmBin} --prefix backend run test`, `${npmBin} --prefix frontend run test`, `${npmBin} --prefix frontend run lint`]
      : [`${npmBin} --prefix backend run test`, `${npmBin} --prefix backend run build`];

  const results = [];
  for (const cmd of cmds) {
    try {
      const out = execSync(cmd, { cwd: ROOT_DIR, encoding: "utf-8", stdio: "pipe" });
      const tail = out.trim().split(/\r?\n/).slice(-8).join("\n");
      results.push({ cmd, ok: true, output: tail });
    } catch (err) {
      const stderr = (err.stderr || err.stdout || err.message || "").toString();
      results.push({ cmd, ok: false, output: stderr.slice(-1000) });
    }
  }
  return results;
}

async function runWeeklyReview(endpoint) {
  const runs = readRuns();
  console.log("\n=== [mf-lead] Revisão Semanal (Loop de Melhoria) ===");
  if (runs.length === 0) {
    console.log("Nenhuma execução registrada ainda em .agents/mercadofacil/runs.jsonl.");
    return;
  }
  const evaluated = runs.filter((r) => typeof r.humanApproved === "boolean");
  const approvedClean = evaluated.filter(
    (r) => r.humanApproved && (r.manualAdjustments === "none" || r.manualAdjustments === "few")
  ).length;
  const metricPct = evaluated.length ? Math.round((approvedClean / evaluated.length) * 100) : 0;
  console.log(`Execuções totais: ${runs.length} (avaliadas pelo humano: ${evaluated.length})`);
  console.log(`Métrica única (% aprovadas com 0 ou poucos ajustes): ${metricPct}%`);

  if (!endpoint) {
    console.log("\n(IA local offline — suba llama-server ou Ollama para gerar automaticamente a proposta de 1 ajuste de prompt.)");
    return;
  }

  const prompt = [
    "Execute o Loop de Melhoria Semanal.",
    `Métrica única atual: ${metricPct}% (${approvedClean}/${evaluated.length}).`,
    "Memória atual:\n" + readTeamMemory(),
    "Logs (runs.jsonl):\n" + JSON.stringify(runs.slice(-20), null, 2),
    "Identifique o agente mais fraco e proponha EXATAMENTE UMA mudança cirúrgica de prompt. Não aplique nada sem meu sim.",
  ].join("\n\n");

  const proposal = await callLocalAgent(endpoint, "mf-lead", prompt, 0.2);
  console.log("\n" + proposal + "\n");
}

function getRealGitDiff(appliedFiles) {
  if (!appliedFiles || appliedFiles.length === 0) return "(nenhum arquivo aplicado)";
  try {
    const quoted = appliedFiles.map((f) => `"${f}"`).join(" ");
    const diff = execSync(`git diff -- ${quoted}`, { cwd: ROOT_DIR, encoding: "utf-8", stdio: "pipe" }).trim();
    if (!diff) return "(arquivos aplicados sem diff visível ou arquivos novos não rastreados)";
    return diff.length > 4000 ? `${diff.slice(0, 4000)}\n...[diff truncado]` : diff;
  } catch {
    return "(não foi possível obter git diff)";
  }
}

async function runGraph({ mode, task, layer, files, apply, autoApprove }) {
  const endpoint = await discoverLocalAI();
  if (!endpoint) {
    console.error(
      "Nenhum servidor de IA local encontrado (testados: LLAMA_SERVER_URL, 127.0.0.1:8080, 127.0.0.1:1234, 127.0.0.1:11434/v1).\n" +
        "Suba seu llama-server local em outro terminal: powershell -ExecutionPolicy Bypass -File scripts/start-llama-code.ps1"
    );
    process.exit(1);
  }

  console.log(`\n[IA Local Gratuita v3.1] Conectado em ${endpoint.baseUrl} (modelo: ${endpoint.modelId})`);
  const memory = readTeamMemory();
  const resolvedFiles = files && files.length > 0 ? files : autoDiscoverContextFiles(task, layer);
  console.log(`[Contexto] Arquivos carregados (${files?.length ? "manual" : "auto"}): ${resolvedFiles.join(", ")}`);
  const filesContext = readContextFiles(resolvedFiles);

  let auditorOut = "";
  let plannerOut = "";
  if (mode === "audit") {
    auditorOut = await callLocalAgent(endpoint, "mf-auditor", `Pedido: ${task}\n\nArquivos:\n${filesContext}`);
    console.log("\n[mf-auditor]\n" + auditorOut);
  } else {
    console.log("\n--- [FAN-OUT PARALELO] mf-auditor || mf-planner ---");
    const plannerPrompt = [
      `Pedido: ${task}`,
      `Arquivos reais existentes no repositório (USE EXATAMENTE estes caminhos; não invente pastas novas): ${resolvedFiles.join(", ")}`,
      `Memória do time:\n${memory}`,
    ].join("\n\n");
    [auditorOut, plannerOut] = await Promise.all([
      callLocalAgent(endpoint, "mf-auditor", `Pedido: ${task}\n\nArquivos:\n${filesContext}`),
      callLocalAgent(endpoint, "mf-planner", plannerPrompt),
    ]);
    console.log("\n[mf-auditor]\n" + auditorOut);
    console.log("\n[mf-planner]\n" + plannerOut);
  }

  let round = 0;
  let builderOut = "";
  let checkerOut = "";
  let verdict = { status: "REPROVADO", score: 0, routeTo: "mf-builder", parsedVia: "init" };
  let validationResults = [];
  let validationSummary = "";
  let appliedFiles = [];
  let allBackups = [];
  let rolledBack = false;

  while (round < MAX_QUALITY_ROUNDS) {
    round += 1;
    console.log(`\n=== [LOOP DE QUALIDADE — Rodada ${round}/${MAX_QUALITY_ROUNDS}] ===`);

    if (mode !== "audit") {
      const builderInput = [
        `Pedido: ${task}`,
        `Diagnóstico mf-auditor:\n${auditorOut}`,
        `Mini-spec mf-planner:\n${plannerOut}`,
        round > 1 ? `Correções exigidas pelo mf-checker na rodada anterior:\n${checkerOut}` : "",
        `Arquivos de referência:\n${filesContext}`,
        apply ? BUILDER_APPLY_CONTRACT : "",
      ]
        .filter(Boolean)
        .join("\n\n");

      builderOut = await callLocalAgent(endpoint, "mf-builder", builderInput, 0.2, apply ? 3200 : 1400);
      console.log("\n[mf-builder]\n" + builderOut);

      if (apply) {
        const blocks = extractFileBlocks(builderOut);
        if (blocks.length > 0) {
          const { applied, backups } = applyFileBlocksSafely(blocks);
          appliedFiles = applied;
          allBackups.push(...backups);
          console.log(`[--apply] Arquivos gravados com backup: ${applied.join(", ")}`);
        }
      }
    }

    validationResults = runValidationCommands(layer);
    validationSummary = validationResults
      .map((r) => `- ${r.cmd}: ${r.ok ? "OK" : "FALHOU"}\n${r.output}`)
      .join("\n");

    const realDiff = apply ? getRealGitDiff(appliedFiles) : "";
    const applyNotice = apply
      ? appliedFiles.length > 0
        ? `Arquivos efetivamente gravados (--apply): ${appliedFiles.join(", ")}\n\nDiff real (git diff):\n\`\`\`diff\n${realDiff}\n\`\`\``
        : "ATENÇÃO CRÍTICA: --apply estava ativo, mas NENHUM arquivo foi gravado pelo mf-builder (reprove se a tarefa exigia editar código)."
      : "";

    const checkerInput = [
      `Rodada atual: ${round}/${MAX_QUALITY_ROUNDS}`,
      `Pedido: ${task}`,
      plannerOut ? `Mini-spec mf-planner:\n${plannerOut}` : `Diagnóstico mf-auditor:\n${auditorOut}`,
      builderOut ? `Entrega mf-builder:\n${builderOut}` : "",
      applyNotice,
      `Saída real de TestTools:\n${validationSummary}`,
      CHECKER_JSON_CONTRACT,
    ]
      .filter(Boolean)
      .join("\n\n");

    checkerOut = await callLocalAgent(endpoint, "mf-checker", checkerInput);
    verdict = parseCheckerVerdict(checkerOut);
    console.log(
      `\n[mf-checker] (${verdict.parsedVia}) Status: ${verdict.status} | Nota: ${verdict.score ?? "N/A"}/10\n${checkerOut}`
    );

    if (verdict.status === "APROVADO") break;
    if (round < MAX_QUALITY_ROUNDS && verdict.routeTo === "mf-planner" && mode !== "audit") {
      plannerOut = await callLocalAgent(
        endpoint,
        "mf-planner",
        `Corrija a mini-spec conforme o mf-checker:\n${checkerOut}\n\nSpec anterior:\n${plannerOut}`
      );
    }
  }

  const validationPassed = validationResults.every((r) => r.ok);
  if (apply && allBackups.length > 0 && !validationPassed) {
    console.log("\n[--apply] Testes/build falharam após o limite de rodadas — executando rollback automático...");
    rollbackBackups(allBackups);
    rolledBack = true;
  }

  const timestamp = new Date().toISOString();
  const reportPath = saveMarkdownReport({
    timestamp,
    mode,
    layer,
    apply,
    model: endpoint.modelId,
    task,
    verdict,
    rounds: round,
    validationPassed,
    appliedFiles,
    rolledBack,
    auditorOut,
    plannerOut,
    builderOut,
    validationSummary,
    checkerOut,
  });
  console.log(`\nRelatório salvo em: ${reportPath}`);

  let humanApproved = false;
  let manualAdjustments = "pending";
  if (autoApprove) {
    humanApproved = verdict.status === "APROVADO" && validationPassed;
    manualAdjustments = humanApproved ? "none" : "major";
  } else {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    const ans = await rl.question("Você aprova esta entrega? (s/n): ");
    humanApproved = /^s/i.test(ans.trim());
    if (humanApproved) {
      const adj = await rl.question("Precisou de ajustes manuais? (none / few / major): ");
      manualAdjustments = adj.trim() || "none";
    } else {
      manualAdjustments = "rejected";
    }
    rl.close();
  }

  appendRun({
    timestamp,
    version: "v3.1",
    mode,
    task,
    layer,
    model: endpoint.modelId,
    rounds: round,
    checkerStatus: verdict.status,
    checkerScore: verdict.score,
    parsedVia: verdict.parsedVia,
    validationPassed,
    appliedFiles,
    rolledBack,
    humanApproved,
    manualAdjustments,
    reportPath: path.relative(ROOT_DIR, reportPath).replace(/\\/g, "/"),
  });
  console.log("Execução registrada em .agents/mercadofacil/runs.jsonl");
  return {
    ok: verdict.status === "APROVADO" && validationPassed && !rolledBack,
    score: verdict.score,
    reportPath: path.relative(ROOT_DIR, reportPath).replace(/\\/g, "/"),
  };
}

async function runQueue(queueFileArg) {
  const queuePath = path.resolve(ROOT_DIR, queueFileArg || ".agents/mercadofacil/queue.json");
  if (!fs.existsSync(queuePath)) {
    console.error(`Fila não encontrada: ${queuePath}`);
    process.exit(1);
  }
  const items = JSON.parse(fs.readFileSync(queuePath, "utf-8"));
  const pending = items.filter((item) => item.status === "pending");
  console.log(`\n=== [team:queue] ${pending.length} tarefa(s) pendente(s) em ${path.relative(ROOT_DIR, queuePath)} ===`);
  if (pending.length === 0) {
    console.log("Nenhuma tarefa pendente na fila.");
    return;
  }

  for (const item of pending) {
    console.log(`\n>>> [FILA ${item.id}] ${item.task}`);
    try {
      const res = await runGraph({
        mode: item.apply === false ? "audit" : "run",
        task: item.task,
        layer: item.layer || "backend",
        files: item.files || [],
        apply: Boolean(item.apply),
        autoApprove: true,
      });
      item.status = res.ok ? "done" : "failed";
      item.score = res.score;
      item.reportPath = res.reportPath;
    } catch (err) {
      item.status = "failed";
      item.error = err.message;
      console.error(`[FILA ${item.id}] Erro:`, err.message);
    }
    fs.writeFileSync(queuePath, JSON.stringify(items, null, 2) + "\n", "utf-8");
  }

  console.log("\n=== [RESUMO FINAL DA FILA] ===");
  for (const item of items) {
    console.log(`- [${item.id}] ${item.status.toUpperCase()} | nota: ${item.score ?? "N/A"} | ${item.task}`);
  }
}

function parseArgs(argv) {
  const [cmd = "status", ...rest] = argv;
  const opts = { cmd, task: "", layer: "backend", files: [], apply: false, autoApprove: false };
  const positional = [];
  for (let i = 0; i < rest.length; i++) {
    const a = rest[i];
    if (a === "--layer") opts.layer = rest[++i] || "backend";
    else if (a === "--files") opts.files = (rest[++i] || "").split(",").filter(Boolean);
    else if (a === "--apply") opts.apply = true;
    else if (a === "--yes") opts.autoApprove = true;
    else positional.push(a);
  }
  opts.task = positional.join(" ").trim();
  return opts;
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.cmd === "status") {
    const endpoint = await discoverLocalAI();
    const runs = readRuns();
    console.log("Versão do Runner: v3.1");
    console.log("Skills instaladas:", fs.readdirSync(SKILLS_DIR).filter((d) => d.startsWith("mf-")).join(", "));
    console.log("Memória:", fs.existsSync(MEMORY_PATH) ? MEMORY_PATH : "ausente");
    console.log("Execuções registradas:", runs.length);
    console.log("IA Local:", endpoint ? `${endpoint.baseUrl} (${endpoint.modelId})` : "offline (suba llama-server ou Ollama)");
  } else if (opts.cmd === "weekly") {
    const endpoint = await discoverLocalAI();
    await runWeeklyReview(endpoint);
  } else if (opts.cmd === "queue") {
    await runQueue(opts.task);
  } else if (opts.cmd === "run" || opts.cmd === "audit") {
    if (!opts.task) {
      console.error("Informe a tarefa. Ex.: node scripts/mf-agent-team.mjs run \"Expor rota\" --apply");
      process.exit(1);
    }
    await runGraph({ ...opts, mode: opts.cmd });
  } else {
    console.error(`Comando desconhecido: ${opts.cmd}. Use: status | run | audit | queue | weekly`);
    process.exit(1);
  }
}
