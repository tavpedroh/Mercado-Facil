# Memória do Time — Mercado Fácil

## Contexto do Projeto
- **Produto:** Mercado Fácil — folheto digital de ofertas de supermercados, comparador de preços, lista de compras inteligente, mapa com geolocalização e scrapers multi-cidade.
- **Backend:** Node.js, Express 5, TypeScript (CommonJS), Mongoose (MongoDB), Zod v4, Helmet (`backend/src/`).
- **Frontend:** React 19, TypeScript, Vite, React Router v7 (`frontend/src/`).
- **Testes:** `node:test` + `node:assert/strict` (`npm.cmd --prefix backend run test`, `npm.cmd --prefix frontend run test`).
- **Build & Lint:** `npm.cmd --prefix backend run build`, `npm.cmd --prefix frontend run build`, `npm.cmd --prefix frontend run lint`.
- **IA Local Gratuita:** `llama-server` (`Qwen3.5-9B-Q4_K_M.gguf`, 16k contexto) via `LLAMA_SERVER_URL`, `http://127.0.0.1:8080`, `http://127.0.0.1:1234` ou Bionic.

## Regras de Negócio Fixas
1. Preços devem ser números finitos `> 0`; descontos percentuais entre `0` e `100`.
2. Ofertas vencidas (`dataValidade < agora`) não entram em alertas disparados nem em cálculos de ofertas ativas quando `ativos=true`.
3. Módulos puros de domínio (`backend/src/utils/`, `frontend/src/utils/`) não devem depender de MongoDB vivo nem de `window`/`document` para facilitar testes unitários em Node.
4. No Windows com PowerShell restrito, usar `npm.cmd` em vez de `npm` (para evitar erro de `npm.ps1`).

## Lições Aprendidas
- `F9.1` (`backend/src/utils/historicoPrecos.ts`) e `F9.3` (`frontend/src/utils/seletorCidade.ts`) já integrados (`POST /estatisticas/analisar-promocao` e `Filtros.tsx`/`filtrosOfertas.ts`).
- Manter saídas do `mf-auditor` e `mf-planner` enxutas (< 40 linhas) para caber com folga na janela de 16k do modelo local.
- **Semana 1 (Loop de Melhoria — 88%):** em modelos 9B com `--apply`, sempre incluir os contratos reais do backend nos `--files` de tarefas de cliente API e exigir no `mf-builder` que rotas/assinaturas fora do escopo nunca sejam alteradas.
- **Semana 2 (Loop de Melhoria — 67%):** `mf-planner` agora explicita preservação dos testes de regressão existentes ao planejar adições (ex.: novas cidades/mercados).
