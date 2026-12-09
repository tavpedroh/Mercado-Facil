# Mercado Fácil

Aplicação full-stack para consulta de ofertas de supermercados (folheto digital), busca e ordenação, comparador de preços entre mercados, lista de compras inteligente com simulador de economia, mapa interativo com geolocalização e cadastro de produtos.

## Funcionalidades

- **Folheto interativo:** vitrine de *"Maiores Ofertas"*, busca por nome/marca/descrição, filtros por categoria, mercado e *"Só promoções"*, além de ordenação por mais recentes, preço, desconto e nome (A-Z / Z-A).
- **Comparador de preços e detalhes do produto:** identifica automaticamente produtos equivalentes em mercados diferentes, destaca o selo *"Melhor preço"* e abre um diálogo detalhado ao clicar em qualquer produto comparando todos os mercados.
- **Lista de compras inteligente (`/lista`):** persistida em `localStorage`, permite ajustar quantidades e simula tanto o custo da compra completa em um único mercado quanto o **Plano Econômico** (menor preço item a item).
- **Mapa com múltiplos mercados e geolocalização:** exibe todos os mercados simultaneamente com `InfoWindow` detalhado, calcula distâncias em km usando a localização do usuário e filtra ofertas ao clicar em um mercado.
- **Cadastros completos (`/cadastroProduto`, `/cadastroMercado`, `/cadastroCategoria`):** formulários validados para produtos, mercados (com coordenadas opcionais) e categorias integrados à API.

## Tecnologias

- **Frontend:** React 19, TypeScript, Vite, React Router v7, Google Maps JS API
- **Backend:** Node.js, Express 5, TypeScript, Mongoose (MongoDB), Zod v4, Helmet

## Estrutura do Projeto

```text
mercadofacil/
├── backend/                # API REST (Express + MongoDB)
│   ├── src/
│   │   ├── controllers/    # Regras de negócio (mercados e produtos)
│   │   ├── middlewares/    # Validação Zod e tratamento global de erros
│   │   ├── models/         # Schemas Mongoose (Mercado GeoJSON 2dsphere, Produto)
│   │   ├── routes/         # Rotas REST
│   │   ├── scripts/        # Seed inicial (seed.ts)
│   │   ├── validators/     # Schemas de entrada Zod
│   │   └── server.ts       # Ponto de entrada
│   └── .env.example
├── frontend/               # SPA React + Vite
│   ├── src/
│   │   ├── components/
│   │   ├── constants/
│   │   ├── pages/
│   │   ├── services/
│   │   └── types/
│   └── .env.example
└── package.json            # Scripts auxiliares da raiz
```

## Configuração

### 1. Instalar dependências

```bash
npm run install:all
```

### 2. Variáveis de ambiente

Copie os arquivos de exemplo e preencha suas credenciais:

- **Backend:** copie `backend/.env.example` para `backend/.env`
  ```env
  PORT=3000
  MONGODB_URI=mongodb+srv://<usuario>:<senha>@<cluster>.mongodb.net/mercadofacil
  CORS_ORIGIN=http://localhost:5173
  ```
- **Frontend:** copie `frontend/.env.example` para `frontend/.env`
  ```env
  VITE_API_URL=http://localhost:3000
  VITE_GOOGLE_MAPS_API_KEY=sua_chave_google_maps_aqui
  VITE_GOOGLE_MAPS_MAP_ID=
  ```

### 3. (Opcional) Popular dados iniciais

Com o `backend/.env` configurado, você pode criar os mercados e ofertas de exemplo com:

```bash
npm run seed:backend
```

## Executando localmente

Em dois terminais separados:

```bash
# Terminal 1 - Backend
npm run dev:backend

# Terminal 2 - Frontend
npm run dev:frontend
```

## Scripts úteis

- `npm run build` — compila backend (`tsc`) e frontend (`tsc -b && vite build`)
- `npm run lint` — executa o ESLint no frontend
- `npm run seed:backend` — popula mercados e ofertas iniciais no MongoDB

## Endpoints da API

### Status
- `GET /` — informações básicas da API
- `GET /health` — status da API e conexão com o MongoDB

### Categorias
- `GET /categorias` — lista todas as categorias ordenadas por nome
- `GET /categorias/:id` — busca uma categoria por ID
- `POST /categorias` — cadastra uma nova categoria (`nome`, `descricao`)
- `PUT /categorias/:id` e `PATCH /categorias/:id` — atualiza uma categoria
- `DELETE /categorias/:id` — remove uma categoria

### Mercados
- `GET /mercados` — lista mercados (suporta `?busca=`, `?lat=&lng=&raioKm=10` por proximidade)
- `GET /mercados/:id` — busca um mercado por ID
- `POST /mercados` — cadastra um novo mercado (`nome`, `coordenadas: { lat, lng }`, `endereco`, `telefone`, `horarioFuncionamento`, `logoUrl`)
- `PUT /mercados/:id` e `PATCH /mercados/:id` — atualiza dados do mercado (sincroniza `nome` nos produtos vinculados)
- `DELETE /mercados/:id` — remove um mercado (retorna `409` se houver produtos vinculados)

### Produtos
- `GET /produtos` — lista paginada `{ dados, paginacao }` com suporte a:
  - `?busca=` (nome, descrição ou marca)
  - `?categoria=`
  - `?mercado=` ou `?mercadoId=`
  - `?apenasComDesconto=true`
  - `?ativos=true` (oculta ofertas vencidas)
  - `?ordenar=recentes|menor_preco|maior_preco|maior_desconto`
  - `?page=1&limit=50`
- `GET /produtos/:id` — detalhes de um produto (com dados do mercado vinculado)
- `POST /produtos` — cadastra um produto validado com Zod
- `PUT /produtos/:id` e `PATCH /produtos/:id` — atualiza um produto
- `DELETE /produtos/:id` — remove um produto

### Estatísticas e Promoções
- `GET /estatisticas/resumo` — métricas gerais do catálogo, maiores descontos e ranking de mercados
- `POST /estatisticas/analisar-promocao` — valida com Zod e analisa histórico de preços + detecção de falsa promoção (*"metade do dobro"*)

## Time de Agentes IA Local (100% Gratuito)

O repositório inclui um time multiagente de engenharia (`mf-lead`, `mf-auditor`, `mf-planner`, `mf-builder`, `mf-checker`) com fan-out paralelo, loop de qualidade (máx. 2 rodadas), aprovação humana e revisão semanal, rodando **100% grátis** via Skills no Antigravity ou IA local (`llama-server` / LM Studio / Ollama).

**Instalação e uso em 3 passos:**
1. Suba o servidor local (`llama-server` na porta `8080`, LM Studio na `1234` ou Ollama na `11434`).
2. Confira o status: `npm.cmd run team:status`
3. Rode uma tarefa: `npm.cmd run team:run -- "Sua tarefa" --layer backend --apply` (ou `team:audit` / `team:weekly` / `team:test`).

Documentação completa em [`.agents/mercadofacil/README.md`](.agents/mercadofacil/README.md).


## Deploy Público Gratuito (3 passos)

1. **Backend no Render (Free Tier):** conecte o repositório no Render usando o manifesto [`render.yaml`](render.yaml) (`rootDir: backend`, `healthCheckPath: /health`) e defina `MONGODB_URI` e `CORS_ORIGIN` (URL do frontend na Vercel).
2. **Frontend na Vercel (Free Tier):** importe o repositório apontando o Root Directory para `frontend/` (o arquivo [`frontend/vercel.json`](frontend/vercel.json) já garante rotas SPA como `/lista` e `/produtos`) e defina `VITE_API_URL` com a URL pública do Render.
3. **Encartes em lote (IA local gratuita):** coloque imagens na pasta `encartes/<nome-do-mercado>/`, suba o servidor local com visão (`npm.cmd run ai:server:vision`) e rode `npm.cmd run encartes:importar:dry` (ou `npm.cmd run encartes:importar` para gravar no MongoDB Atlas).
