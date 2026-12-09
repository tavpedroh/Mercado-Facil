# Rotina Semanal de Evolução do Sistema — Mercado Fácil

Esta rotina combina **criação de funcionalidades novas** com **melhoria contínua das funcionalidades já existentes**, rodando **100% grátis** com o time de agentes local (`Qwen3.5-9B` via `llama-server`) + Antigravity.

---

## Regra da Semana (Equilíbrio 60 / 40)

Toda semana o backlog deve ter exatamente:
- **1 Funcionalidade Nova (60%):** 1 incremento de alto impacto para o usuário, quebrado em **2 a 3 tarefas atômicas** (`backend` → `frontend` → `testes`).
- **2 Melhorias em Funcionalidades Existentes (40%):** 1 melhoria de **UI/UX ou performance** + 1 melhoria de **resiliência/qualidade** (ex.: scraper, validação Zod, cobertura de testes).

> **Regra de ouro:** nunca chamar a `v1` de uma funcionalidade de pronta. Toda feature nova passa por pelo menos **1 ciclo de melhoria (`v1 → v2`)** na semana seguinte após uso real no navegador.

---

## Cadência Semanal (Segunda a Domingo)

### Segunda-feira — Descoberta, Priorização e Loop de Melhoria (20 min)
1. **Conferir IA local:**
   ```powershell
   npm.cmd run team:status
   # Se offline:
   powershell -ExecutionPolicy Bypass -File scripts/start-llama-code.ps1
   ```
2. **Rodar o Loop de Melhoria Semanal do time:**
   ```powershell
   npm.cmd run team:weekly
   ```
   - Avaliar a métrica única (`% aprovadas com 0 ou poucos ajustes`).
   - Aprovar (**ou não**) **1 única mudança cirúrgica** no prompt do agente mais fraco.
3. **Escolher o escopo da semana** (1 feature nova + 2 melhorias existentes) e escrever em `.agents/mercadofacil/queue.json`:
   - Sempre incluir em `files` os arquivos reais de contrato (ex.: validator/controller do backend quando a tarefa for no frontend).
   - Manter cada tarefa focada em **1 a 3 arquivos**.

---

### Terça-feira — Construção da Funcionalidade Nova (`v1` — Backend + Contrato) (30 min)
1. Rodar as tarefas de **backend** da funcionalidade nova via fila local:
   ```powershell
   npm.cmd run team:queue
   ```
2. Inspecionar o `git diff` real das tarefas `DONE`:
   - Confirmar que nenhuma rota ou schema fora do escopo foi alterado.
   - Validar `npm.cmd --prefix backend run test` e `npm.cmd --prefix backend run build`.
3. Se alguma tarefa der `FAILED` (com rollback automático), levar o relatório de `.agents/mercadofacil/reports/` para o Antigravity fechar com precisão.

---

### Quarta-feira — Construção da Funcionalidade Nova (`v1` — Frontend + Integração) (30 min)
1. Rodar as tarefas de **frontend** da funcionalidade nova (cliente `api.ts`, componente/página e testes unitários).
2. Validar a camada completa:
   ```powershell
   npm.cmd --prefix frontend run test
   npm.cmd --prefix frontend run build
   npm.cmd --prefix frontend run lint
   ```
3. Conferir se a nova funcionalidade respeita o Design System em `frontend/src/index.css` (tokens `:root`, **zero verde**, `box-sizing: border-box`, responsivo).

---

### Quinta-feira — Melhoria de Funcionalidades Existentes (`v1 → v2`) + Teste Real (30 min)
1. Rodar as **2 melhorias** planejadas para features existentes (ex.: UX, filtros, comparador, encartes ou resiliência dos scrapers).
2. Subir o app ao vivo para teste real no navegador:
   ```powershell
   npm.cmd run dev:backend
   npm.cmd run dev:frontend
   ```
   *(Se for testar extração de encartes por imagem, subir a IA com visão: `powershell -ExecutionPolicy Bypass -File scripts/start-llama-code.ps1 -WithVision`.)*
3. Navegar pelo fluxo completo em `http://localhost:5173`:
   - Home (`/`) → Busca + Botão **Filtros** → Abas **Insights & Comparador** → Tela `/produtos` → Modal **Detalhes + Falsa Promoção** → `/cadastroProduto` (manual + encarte) → `/lista`.
4. Anotar até **3 pontos de atrito reais** encontrados no uso para virarem as melhorias da semana seguinte (`v2 → v3`).

---

### Sexta-feira — Qualidade Final, Memória do Time & Release (15 min)
1. Rodar a bateria completa de verificação:
   ```powershell
   npm.cmd --prefix backend run test
   npm.cmd --prefix backend run build
   npm.cmd --prefix frontend run test
   npm.cmd --prefix frontend run build
   npm.cmd --prefix frontend run lint
   npm.cmd run team:test
   ```
2. Atualizar `.agents/mercadofacil/team-memory.md` com 1–2 lições novas da semana (manter enxuto, abaixo de 50 linhas).
3. Fazer `git status`, `git commit` em português e `git push origin main`.
4. **Desligar o `llama-server`** para liberar a VRAM da RTX 4060.

---

### Sábado / Domingo — Opcional (Manutenção Passiva — 0 a 10 min)
- Sem desenvolvimento obrigatório.
- Opcional: rodar `npm.cmd run scrape:niteroi:dry` para monitorar se algum supermercado mudou HTML/VTEX e registrar alertas para a segunda-feira.

---

## Banco de Ideias para Próximas Semanas (Funcionalidades + Melhorias)

Use este roteiro para preencher `queue.json` toda segunda-feira:

| Semana | Funcionalidade Nova (60%) | Melhorias em Features Existentes (40%) |
|---|---|---|
| **Semana A** | **Histórico real de preços no MongoDB** (salvar snapshot de preço a cada scraping/edição para alimentar o detector de falsa promoção com dados históricos reais). | 1. Gráfico simples de evolução de preço no `DetalhamentoProduto`.<br>2. Filtro de ofertas com selo *"Promoção verificada"* em `/produtos`. |
| **Semana B** | **Compartilhamento da Lista de Compras + Orçamento visual** (conectar `otimizadorLista.ts` — limite de orçamento e limite de mercados — direto na UI de `/lista`). | 1. Botão **"Copiar para WhatsApp"** na página `/lista`.<br>2. Melhorar responsividade mobile dos cards e header sticky. |
| **Semana C** | **Painel de Alertas de Preço-Alvo** (página ou seção dedicada para listar, pausar e remover alertas já criados via `GET/PATCH/DELETE /alertas`). | 1. Mostrar badge de alertas atingidos no Header.<br>2. Adicionar testes de integração para `encarteController` e `promocaoController`. |
| **Semana D** | **Comparação rápida por preço unitário (R\$/kg e R\$/L)** (exibir o cálculo de `ofertasInsights.ts` nos cards e no comparador). | 1. Ordenação por *"Menor preço por kg/L"* em `/produtos`.<br>2. Auditoria de resiliência e novos mercados em `Rio de Janeiro - RJ`. |

---

## Automação Semanal Sugerida (Antigravity `/schedule`)

Para automatizar a abertura de **Segunda-feira às 09:00**, use `/schedule` com a instrução:

```text
Atue como mf-lead. Leia .agents/mercadofacil/runs.jsonl, .agents/mercadofacil/team-memory.md e .agents/mercadofacil/ROTINA_SEMANAL.md. Calcule a métrica semanal (% de tarefas aprovadas com 0 ou poucos ajustes), proponha EXATAMENTE UMA mudança cirúrgica de prompt no agente mais fraco e sugira o rascunho de queue.json da semana (1 funcionalidade nova + 2 melhorias existentes). Não edite nenhum arquivo até eu responder "sim".
```
