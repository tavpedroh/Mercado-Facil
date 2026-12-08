import { describe, it, afterEach } from "node:test";
import assert from "node:assert/strict";
import {
  CIDADES_SUPORTADAS,
  listarCidadesDisponiveis,
  obterFontesPorCidade,
} from "../src/scrapers/mercadosPorCidade";
import { extrairOfertasDeVtex, type ProdutoVtexBruto } from "../src/scrapers/parsers/vtexParser";
import {
  detectarMimeImagem,
  extrairOfertasDeImagemComIaLocal,
} from "../src/scrapers/parsers/extratorImagemAi";
import {
  classificarErroColeta,
  coletarOfertasPorCidade,
} from "../src/scrapers/coletorCidadesService";

const originalFetch = globalThis.fetch;

describe("F7.6 — Coleta por Cidade, Parser VTEX e Extrator Multimodal", () => {
  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("separa corretamente os mercados entre Niterói, Nova Friburgo e Rio de Janeiro", () => {
    const niteroi = obterFontesPorCidade("niteroi");
    const friburgo = obterFontesPorCidade("nova-friburgo");
    const rio = obterFontesPorCidade("rio-de-janeiro");

    assert.strictEqual(listarCidadesDisponiveis().length, 3);
    assert.strictEqual(CIDADES_SUPORTADAS.length, 3);
    assert.strictEqual(niteroi.length, 3);
    assert.strictEqual(friburgo.length, 3);
    assert.strictEqual(rio.length, 2);
    assert.ok(niteroi.some((f) => f.id === "prezunic-niteroi" && f.estrategia === "vtex"));
    assert.ok(niteroi.some((f) => f.id === "hortifruti-niteroi" && f.estrategia === "vtex"));
    assert.ok(friburgo.some((f) => f.id === "serra-azul-nf" && f.estrategia === "imagem-ia"));
    assert.ok(rio.some((f) => f.id === "zona-sul-rj" && f.estrategia === "vtex"));
    assert.ok(rio.some((f) => f.id === "mundial-rj" && f.estrategia === "texto-encarte"));
  });

  it("obterFontesPorCidade filtra por IDs em case-insensitive", () => {
    const filtradas = obterFontesPorCidade("niteroi", ["PREZUNIC-NITEROI"]);
    assert.strictEqual(filtradas.length, 1);
    assert.strictEqual(filtradas[0].id, "prezunic-niteroi");
  });

  it("extrairOfertasDeVtex calcula desconto ListPrice -> Price, extrai EAN/imagem e ignora indisponíveis", () => {
    const vtexData: ProdutoVtexBruto[] = [
      {
        productName: "Arroz Branco 5kg",
        brand: "Tio João",
        categories: ["/Alimentos/Grãos/"],
        link: "https://www.prezunic.com.br/arroz",
        items: [
          {
            ean: "7891234567890",
            images: [{ imageUrl: "https://cdn.exemplo.com/arroz.jpg" }],
            sellers: [{ commertialOffer: { Price: 24, ListPrice: 30, IsAvailable: true } }],
          },
        ],
      },
      {
        productName: "Leite Sem Estoque 1L",
        link: "https://www.prezunic.com.br/leite",
        items: [
          {
            sellers: [{ commertialOffer: { Price: 5, ListPrice: 6, IsAvailable: false } }],
          },
        ],
      },
    ];

    const ofertas = extrairOfertasDeVtex(vtexData, "Prezunic");
    assert.strictEqual(ofertas.length, 1);
    assert.strictEqual(ofertas[0].nome, "Arroz Branco 5kg");
    assert.strictEqual(ofertas[0].preco, 30);
    assert.strictEqual(ofertas[0].desconto, 20);
    assert.strictEqual(ofertas[0].codigoBarras, "7891234567890");
    assert.strictEqual(ofertas[0].imagemUrl, "https://cdn.exemplo.com/arroz.jpg");
    assert.strictEqual(ofertas[0].unidade, "kg");
  });

  it("detectarMimeImagem identifica jpg, png e webp corretamente", () => {
    assert.strictEqual(detectarMimeImagem("encarte.jpg"), "image/jpeg");
    assert.strictEqual(detectarMimeImagem("encarte.png"), "image/png");
    assert.strictEqual(detectarMimeImagem("encarte.webp"), "image/webp");
    assert.throws(() => detectarMimeImagem("encarte.bmp"), /Formato de imagem não suportado/);
  });

  it("extrairOfertasDeImagemComIaLocal envia payload multimodal image_url e valida via Zod", async () => {
    let payloadEnviado: Record<string, unknown> | null = null;

    globalThis.fetch = (async (_url, init) => {
      payloadEnviado = JSON.parse(String(init?.body)) as Record<string, unknown>;
      return new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify([
                  { nome: "Café Pilão 500g", preco: 19.9, desconto: 15, categoria: "Alimentos", unidade: "g" },
                  { nome: "X", preco: -10 },
                ]),
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }) as typeof fetch;

    const buffer = Buffer.from("fake-image-bytes");
    const ofertas = await extrairOfertasDeImagemComIaLocal(
      { buffer, mimeType: "image/png" },
      "Supermercado Serra Azul",
      { baseUrl: "http://127.0.0.1:52577" }
    );

    assert.strictEqual(ofertas.length, 1);
    assert.strictEqual(ofertas[0].nome, "Café Pilão 500g");
    assert.strictEqual(ofertas[0].preco, 19.9);

    const messages = (payloadEnviado as unknown as { messages: Array<{ content: unknown }> }).messages;
    const userContent = messages[1].content as Array<{ type: string; image_url?: { url: string } }>;
    assert.ok(Array.isArray(userContent));
    assert.ok(userContent[1].image_url?.url.startsWith("data:image/png;base64,"));
  });

  it("coletarOfertasPorCidade em dryRun processa HTTP 206 VTEX para Niterói sem gravar no banco", async () => {
    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify([
          {
            productName: "Refrigerante Cola 2L",
            brand: "Coca-Cola",
            items: [
              {
                ean: "7894900011517",
                sellers: [{ commertialOffer: { Price: 8.99, ListPrice: 10.99, IsAvailable: true } }],
              },
            ],
          },
        ]),
        { status: 206, headers: { "Content-Type": "application/json" } }
      )) as typeof fetch;

    const relatorios = await coletarOfertasPorCidade({
      cidade: "niteroi",
      mercadosIds: ["prezunic-niteroi"],
      dryRun: true,
      rateLimitMs: 0,
    });

    assert.strictEqual(relatorios.length, 1);
    assert.strictEqual(relatorios[0].mercado, "Prezunic");
    assert.strictEqual(relatorios[0].coletadas, 1);
    assert.strictEqual(relatorios[0].validas, 1);
    assert.strictEqual(relatorios[0].criadas, 0);
  });

  it("extrairOfertasDeVtex trata ListPrice nulo/NaN/Infinity sem gerar NaN no desconto", () => {
    const vtexData: ProdutoVtexBruto[] = [
      {
        productName: "Feijão Preto 1kg",
        items: [
          {
            sellers: [
              {
                commertialOffer: {
                  Price: 7.5,
                  ListPrice: Number.POSITIVE_INFINITY,
                  IsAvailable: true,
                },
              },
            ],
          },
        ],
      },
      {
        productName: "Macarrão 500g",
        items: [
          {
            sellers: [
              {
                commertialOffer: {
                  Price: 4.2,
                  ListPrice: undefined,
                  IsAvailable: true,
                },
              },
            ],
          },
        ],
      },
    ];

    const ofertas = extrairOfertasDeVtex(vtexData, "Prezunic");
    assert.strictEqual(ofertas.length, 2);
    assert.strictEqual(ofertas[0].preco, 7.5);
    assert.strictEqual(ofertas[0].desconto, 0);
    assert.strictEqual(ofertas[1].preco, 4.2);
    assert.strictEqual(ofertas[1].desconto, 0);
  });

  it("coletarOfertasPorCidade classifica AbortError/TimeoutError como tipoErro='timeout'", async () => {
    const erroTimeout = new Error("The operation was aborted");
    erroTimeout.name = "TimeoutError";

    const classificado = classificarErroColeta(erroTimeout, "Prezunic", 5000);
    assert.strictEqual(classificado.tipoErro, "timeout");
    assert.ok(classificado.mensagem.includes("Timeout (5000ms)"));

    globalThis.fetch = (async () => {
      throw erroTimeout;
    }) as typeof fetch;

    const relatorios = await coletarOfertasPorCidade({
      cidade: "niteroi",
      mercadosIds: ["prezunic-niteroi"],
      dryRun: true,
      timeoutMs: 5000,
      rateLimitMs: 0,
    });

    assert.strictEqual(relatorios[0].tipoErro, "timeout");
    assert.ok(relatorios[0].erro?.includes("Prezunic"));
  });

  it("coletarOfertasPorCidade registra aviso observável quando fallback HTML/texto retorna vazio", async () => {
    globalThis.fetch = (async () =>
      new Response("<html><body><p>Sem ofertas hoje</p></body></html>", {
        status: 200,
        headers: { "Content-Type": "text/html" },
      })) as typeof fetch;

    const relatorios = await coletarOfertasPorCidade({
      cidade: "niteroi",
      mercadosIds: ["guanabara-niteroi"],
      dryRun: true,
      rateLimitMs: 0,
    });

    assert.strictEqual(relatorios.length, 1);
    assert.strictEqual(relatorios[0].coletadas, 0);
    assert.ok(relatorios[0].aviso?.includes("Fallback texto-encarte"));
  });
});
