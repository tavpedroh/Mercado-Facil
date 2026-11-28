import { describe, it, afterEach, mock } from "node:test";
import assert from "node:assert/strict";
import Mercado from "../src/models/Mercado";
import Produto from "../src/models/Produto";
import {
  MERCADOS_NOVA_FRIBURGO,
  obterFontesAtivas,
  type OfertaColetada,
} from "../src/scrapers/mercadosNovaFriburgo";
import {
  extrairOfertasDeJsonLd,
  extrairOfertasDeTextoEncarte,
  inferirCategoria,
  inferirUnidade,
} from "../src/scrapers/parsers/jsonLdParser";
import { extrairOfertasComIaLocal } from "../src/scrapers/parsers/extratorLocalAi";
import {
  coletarEIngerirNovaFriburgo,
  ingerirOfertasNoBanco,
} from "../src/scrapers/ingestaoService";

const originalFetch = globalThis.fetch;

describe("F6.5 — Pipeline de Scraping e Ingestão (Nova Friburgo - RJ)", () => {
  afterEach(() => {
    mock.restoreAll();
    globalThis.fetch = originalFetch;
  });

  describe("Catálogo Nova Friburgo", () => {
    it("contém os 4 supermercados de Nova Friburgo com coordenadas válidas", () => {
      assert.strictEqual(MERCADOS_NOVA_FRIBURGO.length, 4);
      const ids = MERCADOS_NOVA_FRIBURGO.map((m) => m.id);
      assert.ok(ids.includes("serra-azul"));
      assert.ok(ids.includes("casa-friburgo"));
      assert.ok(ids.includes("rede-supermarket"));
      assert.ok(ids.includes("atacadao-nf"));

      for (const m of MERCADOS_NOVA_FRIBURGO) {
        assert.ok(m.coordenadas.lat < -22.0 && m.coordenadas.lat > -23.0);
        assert.ok(m.coordenadas.lng < -42.0 && m.coordenadas.lng > -43.0);
      }
    });

    it("obterFontesAtivas filtra por IDs quando informado", () => {
      assert.strictEqual(obterFontesAtivas().length, 4);
      const filtradas = obterFontesAtivas(["serra-azul", "casa-friburgo"]);
      assert.strictEqual(filtradas.length, 2);
      assert.deepStrictEqual(
        filtradas.map((f) => f.id),
        ["serra-azul", "casa-friburgo"]
      );
    });
  });

  describe("Parsers JSON-LD e Texto de Encarte", () => {
    it("infere categoria e unidade corretamente", () => {
      assert.strictEqual(inferirCategoria("Refrigerante Coca-Cola 2L"), "Bebidas");
      assert.strictEqual(inferirCategoria("Detergente Ypê 500ml"), "Limpeza");
      assert.strictEqual(inferirCategoria("Shampoo Anticaspa 400ml"), "Higiene");
      assert.strictEqual(inferirCategoria("Arroz Tipo 1 5kg"), "Mercearia");

      assert.strictEqual(inferirUnidade("Arroz 5kg"), "kg");
      assert.strictEqual(inferirUnidade("Café 500g"), "g");
      assert.strictEqual(inferirUnidade("Refrigerante 2L"), "L");
      assert.strictEqual(inferirUnidade("Detergente 500ml"), "ml");
    });

    it("extrairOfertasDeJsonLd lê ItemList/@graph com Product e calcula desconto", () => {
      const html = `
        <html><head>
          <script type="application/ld+json">
            {
              "@context": "https://schema.org",
              "@graph": [
                {
                  "@type": "ItemList",
                  "itemListElement": [
                    {
                      "@type": "ListItem",
                      "item": {
                        "@type": "Product",
                        "name": "Arroz Tipo 1 5kg",
                        "brand": { "@type": "Brand", "name": "Tio João" },
                        "gtin13": "7891234567890",
                        "offers": {
                          "@type": "Offer",
                          "price": "24.90",
                          "highPrice": "30.00",
                          "priceValidUntil": "2026-12-31"
                        }
                      }
                    }
                  ]
                }
              ]
            }
          </script>
        </head></html>
      `;

      const ofertas = extrairOfertasDeJsonLd(html, "Supermercado Serra Azul");
      assert.strictEqual(ofertas.length, 1);
      assert.strictEqual(ofertas[0].nome, "Arroz Tipo 1 5kg");
      assert.strictEqual(ofertas[0].marca, "Tio João");
      assert.strictEqual(ofertas[0].codigoBarras, "7891234567890");
      assert.strictEqual(ofertas[0].preco, 30);
      assert.strictEqual(ofertas[0].desconto, 17);
      assert.strictEqual(ofertas[0].unidade, "kg");
      assert.strictEqual(ofertas[0].categoria, "Mercearia");
    });

    it("extrairOfertasDeTextoEncarte extrai ofertas simples e com desconto 'de R$ X por R$ Y'", () => {
      const texto = [
        "OFERTAS DA SEMANA",
        "Café Pilão 500g de R$ 25,00 por R$ 20,00",
        "Refrigerante Guaraná 2L - R$ 8,99",
      ].join("\n");

      const ofertas = extrairOfertasDeTextoEncarte(texto, "Casa Friburgo Supermercados");
      assert.strictEqual(ofertas.length, 2);
      assert.strictEqual(ofertas[0].nome, "Café Pilão 500g");
      assert.strictEqual(ofertas[0].preco, 25);
      assert.strictEqual(ofertas[0].desconto, 20);
      assert.strictEqual(ofertas[1].nome, "Refrigerante Guaraná 2L");
      assert.strictEqual(ofertas[1].preco, 8.99);
      assert.strictEqual(ofertas[1].categoria, "Bebidas");
    });
  });

  describe("Extrator via IA local (llama-server)", () => {
    it("valida itens retornados pelo llama-server via Zod e descarta inválidos", async () => {
      globalThis.fetch = (async () =>
        new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content:
                    '```json\n[{"nome":"Leite Integral 1L","preco":5.49,"desconto":10,"categoria":"Alimentos","unidade":"L"},{"nome":"A","preco":-5}]\n```',
                },
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )) as typeof fetch;

      const ofertas = await extrairOfertasComIaLocal(
        "Leite Integral 1L R$ 5,49",
        "Supermercado Serra Azul",
        { baseUrl: "http://127.0.0.1:52577" }
      );

      assert.strictEqual(ofertas.length, 1);
      assert.strictEqual(ofertas[0].nome, "Leite Integral 1L");
      assert.strictEqual(ofertas[0].preco, 5.49);
    });
  });

  describe("Serviço de Ingestão Idempotente", () => {
    const fonte = MERCADOS_NOVA_FRIBURGO[0];

    it("em modo dryRun valida via Zod sem chamar MongoDB", async () => {
      const findMercadoMock = mock.method(Mercado, "findOneAndUpdate", async () => null as never);
      const ofertas: OfertaColetada[] = [
        {
          nome: "Arroz 5kg",
          unidade: "kg",
          preco: 25,
          desconto: 10,
          categoria: "Alimentos",
          mercado: fonte.nome,
        },
        {
          nome: "X",
          unidade: "un",
          preco: -1,
          desconto: 0,
          categoria: "Alimentos",
          mercado: fonte.nome,
        },
      ];

      const relatorio = await ingerirOfertasNoBanco(fonte, ofertas, { dryRun: true });
      assert.strictEqual(findMercadoMock.mock.callCount(), 0);
      assert.strictEqual(relatorio.coletadas, 2);
      assert.strictEqual(relatorio.validas, 1);
      assert.strictEqual(relatorio.ignoradas, 1);
      assert.strictEqual(relatorio.criadas, 0);
    });

    it("faz upsert atualizando oferta existente e criando nova oferta", async () => {
      mock.method(Mercado, "findOneAndUpdate", async () => ({ _id: "507f1f77bcf86cd799439011" }) as never);
      let chamadasFind = 0;
      mock.method(Produto, "findOne", async () => {
        chamadasFind += 1;
        return chamadasFind === 1 ? ({ _id: "prod-existente" } as never) : null;
      });
      const updateMock = mock.method(Produto, "findByIdAndUpdate", async () => ({}) as never);
      const createMock = mock.method(Produto, "create", async () => ({ _id: "prod-novo" }) as never);

      const ofertas: OfertaColetada[] = [
        {
          nome: "Arroz 5kg",
          unidade: "kg",
          preco: 24.9,
          desconto: 10,
          categoria: "Alimentos",
          mercado: fonte.nome,
          codigoBarras: "7891234567890",
        },
        {
          nome: "Feijão 1kg",
          unidade: "kg",
          preco: 7.9,
          desconto: 0,
          categoria: "Alimentos",
          mercado: fonte.nome,
        },
      ];

      const relatorio = await ingerirOfertasNoBanco(fonte, ofertas);
      assert.strictEqual(relatorio.validas, 2);
      assert.strictEqual(relatorio.atualizadas, 1);
      assert.strictEqual(relatorio.criadas, 1);
      assert.strictEqual(updateMock.mock.callCount(), 1);
      assert.strictEqual(createMock.mock.callCount(), 1);
    });

    it("coletarEIngerirNovaFriburgo captura erro HTTP de uma fonte sem interromper", async () => {
      globalThis.fetch = (async () => new Response("Indisponível", { status: 503 })) as typeof fetch;

      const relatorios = await coletarEIngerirNovaFriburgo({
        mercadosIds: ["serra-azul"],
        dryRun: true,
        rateLimitMs: 0,
      });

      assert.strictEqual(relatorios.length, 1);
      assert.strictEqual(relatorios[0].mercado, "Supermercado Serra Azul");
      assert.ok(relatorios[0].erro?.includes("HTTP 503"));
    });
  });
});
