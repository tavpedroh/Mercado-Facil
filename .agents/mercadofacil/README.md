# Time de Agentes IA Local — Mercado Fácil (100% Gratuito)

## O que resolve
Automatiza o ciclo completo de engenharia do **Mercado Fácil** (**auditar código real → especificar → implementar/testar → revisar com nota 0–10**) rodando **100% grátis** via **Skills no Google Antigravity** ou **IA local (`llama-server` / LM Studio / Ollama)**, com:
- **Fan-out paralelo** (`mf-auditor` || `mf-planner`) + junção (`mf-lead`).
- **Loop de qualidade** limitado a **2 rodadas** guiado pelo `mf-checker` (JSON estruturado + `npm test`/`build`/`lint`).
- **Modo `--apply` seguro** com backup e rollback automático em caso de falha nos testes.
- **Pausa Human-in-the-Loop** antes de aprovar entregas ou fazer ações externas + **Loop de Melhoria Semanal** via `runs.jsonl`.

## Instalação e Uso em 3 Passos

### Passo 1 — Suba sua IA local gratuita (R$ 0)
Em um terminal, inicie o `llama-server` local (ou LM Studio na porta `1234` / Ollama na porta `11434`):
```powershell
powershell -ExecutionPolicy Bypass -File scripts/start-llama-code.ps1
```

### Passo 2 — Verifique o status do time
```powershell
npm.cmd run team:status
```
Confirme que as 5 skills (`mf-lead`, `mf-auditor`, `mf-planner`, `mf-builder`, `mf-checker`) e o endpoint local (`http://127.0.0.1:8080`) estão ativos.

### Passo 3 — Rode uma tarefa real pelo grafo
```powershell
# Auditoria rápida (somente leitura)
npm.cmd run team:audit -- "Auditar endpoint de promoções" --layer backend

# Ciclo completo (com --apply grava arquivos com backup/rollback automático)
npm.cmd run team:run -- "Sua tarefa aqui" --layer backend --apply

# Revisão semanal (Loop de Melhoria — propõe 1 ajuste de prompt)
npm.cmd run team:weekly

# Testes unitários do próprio orquestrador
npm.cmd run team:test
```

## Estrutura do Time
- `.agents/skills/mf-*/SKILL.md` — Prompts prontos dos 5 agentes (`mf-lead`, `mf-auditor`, `mf-planner`, `mf-builder`, `mf-checker`).
- `.agents/mercadofacil/team-memory.md` — Memória curta lida antes de toda execução.
- `.agents/mercadofacil/runs.jsonl` — Log de execuções e métrica semanal (`% aprovadas com 0 ou poucos ajustes`).
- `scripts/mf-agent-team.mjs` — Orquestrador do grafo em Node.js puro (zero dependências externas).
- `scripts/mf-agent-team.test.mjs` — Testes unitários do orquestrador.
