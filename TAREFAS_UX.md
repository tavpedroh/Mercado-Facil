# Backlog de UI/UX e Alinhamento com Scraper — Mercado Fácil

Decomposição em **6 tarefas atômicas (`UX1` a `UX6`)** pensadas para execução incremental no time de agentes (`npm.cmd run team:queue -- .agents/mercadofacil/queue-ux.json` ou via Antigravity).

---

## Paleta Proposta (Zero Verde)
Substituir o verde atual por tokens CSS em `:root` (`frontend/src/index.css`) com visual moderno de varejo/ofertas:
- **Primária (Header/Ações):** Azul-Marinho / Índigo (`#1e3a8a` / `#2563eb`)
- **Destaque de Oferta / Desconto:** Laranja Âmbar / Coral (`#ea580c` / `#fff7ed`)
- **Melhor Preço / Economia:** Azul-Petróleo / Índigo suave (`#0369a1` / `#e0f2fe`)
- **Fundo & Superfícies:** Off-white limpo (`#f8fafc`), cards `#ffffff`, bordas `#e2e8f0`, texto `#0f172a`

---

## Fila de Tarefas (`UX1` a `UX6`)

| ID | Título | Camada | Arquivos Principais | Objetivo / Critério de Aceite |
|---|---|---|---|---|
| **UX1** | **Nova Identidade Visual (Design Tokens sem Verde)** | `frontend` | `frontend/src/index.css`, `frontend/src/components/Header/Header.css`, `frontend/src/components/Produto/Produto.css`, `frontend/src/components/Filtros/Filtros.css`, `frontend/src/components/FormularioCadastro/FormularioCadastro.css`, `frontend/src/pages/ListaCompras.css` | Criar `:root` com tokens de cor (sem verde), aplicar tipografia limpa (`box-sizing: border-box` global) e remover tons verdes hardcoded de botões, selos e header. |
| **UX2** | **Header Sticky ao Rolar** | `frontend` | `frontend/src/components/Header/Header.tsx`, `frontend/src/components/Header/Header.css` | Tornar o header `position: sticky; top: 0; z-index: 100` com leve sombra e `backdrop-filter: blur(8px)`, acompanhando o scroll sem cobrir o conteúdo inicial. |
| **UX3** | **Corrigir Sobreposição dos Cards de Produto** | `frontend` | `frontend/src/components/Produto/Produto.css`, `frontend/src/components/ListaProdutosPorCategoria/ListaProdutosPorCategoria.css`, `frontend/src/components/VitrineDestaques/VitrineDestaques.css` | Trocar `width: 230px` rígido por grid responsivo (`grid-template-columns: repeat(auto-fill, minmax(220px, 1fr))`), `width: 100%; min-width: 0; box-sizing: border-box`, garantindo zero sobreposição em desktop e mobile. |
| **UX4** | **Botão de Filtros Colapsável (+ Seletor de Cidade)** | `frontend` | `frontend/src/components/Filtros/Filtros.tsx`, `frontend/src/components/Filtros/Filtros.css`, `frontend/src/pages/Folheto/Folheto.tsx` | Manter a busca sempre visível e colocar os demais filtros (categoria, mercado, cidade, faixa de preço, só promoções, ordenação) dentro de um painel retrátil aberto por um botão *"Filtros (N)"* com contador de filtros ativos. |
| **UX5** | **Upload/Adição de Imagens nos Cadastros** | `backend` + `frontend` | `backend/src/validators/produtoValidator.ts`, `backend/src/validators/mercadoValidator.ts`, `frontend/src/components/FormularioCadastro/FormularioProduto.tsx`, `frontend/src/components/FormularioCadastro/FormularioMercado.tsx`, `frontend/src/components/FormularioCadastro/FormularioCadastro.css` | Permitir enviar imagem por **arquivo local** (com redimensionamento/compressão no browser via Canvas para Data URL leve ou URL externa) + **preview instantâneo** e validação de tamanho/formato antes de salvar. |
| **UX6** | **Alinhar Cadastros Manuais com o Scraper Multi-Cidade** | `frontend` + `backend` | `frontend/src/components/FormularioCadastro/FormularioProduto.tsx`, `frontend/src/components/FormularioCadastro/FormularioMercado.tsx`, `frontend/src/constants/mercados.ts`, `backend/src/scrapers/parsers/classificadorCategorias.ts` | Garantir que os cadastros manuais usem as mesmas 8 categorias padrão do scraper, sugiram mercados/cidades conhecidos (Niterói / Nova Friburgo), suportem `validadeOferta`, `desconto` e `codigoBarras`, e não criem duplicatas ao rodar o scraper. |

---

## Como Executar

```powershell
# Rodar a fila de UX no seu Qwen3.5-9B local (custo R$ 0)
npm.cmd run team:queue -- .agents/mercadofacil/queue-ux.json
```

*(Dica: após `UX1`–`UX4`, podemos abrir o frontend no navegador com `/browser` para inspecionar visualmente o novo tema, o header sticky, os filtros colapsáveis e os cards sem sobreposição!)*

---

## Rodada 2 — Novas Tarefas de UI/UX e Importação de Encartes (`UX7` a `UX11`)

| ID | Título | Camada | Arquivos Principais | Objetivo / Critério de Aceite |
|---|---|---|---|---|
| **UX7** | **Agrupar Comparador de Preços + Painel Insights (e zerar verde)** | `frontend` | `frontend/src/pages/Folheto/Folheto.tsx`, `frontend/src/pages/Folheto/Folheto.css`, `frontend/src/components/ComparadorOfertas/ComparadorOfertas.tsx`, `frontend/src/components/ComparadorOfertas/ComparadorOfertas.css` | Unificar o `ComparadorOfertas` dentro do bloco `painel-insights` (com abas ou seções integradas "Resumo & Alertas" + "Comparador de Preços") e trocar `#f4faf4` / `#dcedc8` de `.metrica-card` pelos tokens azuis (`var(--cor-primaria-suave)` / `var(--cor-primaria-borda)`). |
| **UX8** | **Diminuir a largura da barra de pesquisa** | `frontend` | `frontend/src/components/Filtros/Filtros.css` | Reduzir a largura da `.campo-busca` (ex.: `flex: 0 1 320px; max-width: 340px`) mantendo boa usabilidade no mobile (`width: 100%` em telas pequenas) e alinhamento limpo com o botão **Filtros**. |
| **UX9** | **Nova tela "Todos os Produtos" (`/produtos`) + Home enxuta** | `frontend` | `frontend/src/App.tsx`, `frontend/src/pages/TodosProdutos/TodosProdutos.tsx`, `frontend/src/pages/TodosProdutos/TodosProdutos.css`, `frontend/src/pages/Folheto/Folheto.tsx`, `frontend/src/components/ListaProdutosPorCategoria/ListaProdutosPorCategoria.tsx` | Criar rota `/produtos` exibindo o catálogo completo com busca e filtros colapsáveis; na Home (`/`), limitar a exibição inicial a poucos itens em destaque/amostra por categoria + botão **"Ver todos os produtos →"** redirecionando para `/produtos`. |
| **UX10** | **Botão "Ofertas" no Header sempre redireciona para `/`** | `frontend` | `frontend/src/components/Header/Header.tsx` | Garantir que o botão **"Ofertas"** redirecione para a página padrão (`/`) com scroll ao topo (e adicionar link **"Produtos"** para `/produtos`), destacando corretamente a rota ativa. |
| **UX11** | **Importar múltiplos produtos por imagem de encarte (IA Visão Local)** | `backend` + `frontend` | `backend/src/routes/produtos.ts`, `backend/src/controllers/produtoController.ts`, `backend/src/validators/produtoValidator.ts`, `backend/src/scrapers/parsers/extratorImagemAi.ts`, `frontend/src/services/api.ts`, `frontend/src/components/FormularioCadastro/FormularioProduto.tsx` | Criar endpoint `POST /produtos/extrair-encarte` (recebe imagem de encarte em base64 + mercado → usa `extrairOfertasDeImagemComIaLocal` no `llama-server -WithVision` → retorna lista de ofertas detectadas) e adicionar no `/cadastroProduto` um painel **"Importar por imagem de encarte"** para enviar a foto do folheto, revisar os itens detectados e cadastrar todos em lote. |
