import fs from "node:fs";
import path from "node:path";
import { AppError } from "../../middlewares/errorHandler";
import { criarProdutoSchema } from "../../validators/produtoValidator";
import type { OfertaColetada } from "../mercadosNovaFriburgo";
import { inferirCategoria, inferirUnidade } from "./jsonLdParser";
import type { OpcoesExtratorAi } from "./extratorLocalAi";

export type { OpcoesExtratorAi };

function limparRespostaJson(texto: string): string {
  const semThink = texto.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
  const fenceMatch = semThink.match(/```(?:json)?\s*\r?\n([\s\S]*?)```/i);
  if (fenceMatch) {
    return fenceMatch[1].trim();
  }
  return semThink;
}

export function detectarMimeImagem(caminhoArquivo: string): string {
  const ext = path.extname(caminhoArquivo).replace(".", "").toLowerCase();
  switch (ext) {
    case "jpg":
    case "jpeg":
      return "image/jpeg";
    case "png":
      return "image/png";
    case "webp":
      return "image/webp";
    default:
      throw new AppError(`Formato de imagem não suportado: ${caminhoArquivo}`, 400);
  }
}

export async function extrairOfertasDeImagemComIaLocal(
  entrada: string | { buffer: Buffer; mimeType: string },
  nomeMercado: string,
  opcoes: OpcoesExtratorAi
): Promise<OfertaColetada[]> {
  const { baseUrl, apiKey, model = "Qwen3.5-9B-Q4_K_M", timeoutMs = 90000 } = opcoes;

  let bufferImagem: Buffer;
  let mimeImagem: string;

  if (typeof entrada === "string") {
    const caminho = entrada.trim();
    if (!caminho) {
      throw new AppError("Caminho da imagem é obrigatório.", 400);
    }
    mimeImagem = detectarMimeImagem(caminho);
    try {
      bufferImagem = fs.readFileSync(path.resolve(caminho));
    } catch {
      throw new AppError(`Não foi possível ler o arquivo de imagem: ${caminho}`, 400);
    }
  } else {
    bufferImagem = entrada.buffer;
    mimeImagem = entrada.mimeType;
  }

  const dataUri = `data:${mimeImagem};base64,${bufferImagem.toString("base64")}`;
  const url = `${baseUrl.replace(/\/$/, "")}/v1/chat/completions`;

  const payload = {
    model,
    messages: [
      {
        role: "system",
        content:
          "Você é um extrator de ofertas de encartes de supermercado (Instagram/WhatsApp/folheto). Responda APENAS com um JSON array válido, sem explicações.",
      },
      {
        role: "user",
        content: [
          {
            type: "text",
            text: [
              `Leia a imagem do encarte do mercado "${nomeMercado}" e extraia todas as ofertas visíveis em um JSON array.`,
              'Cada objeto deve ter: { "nome": string, "marca"?: string, "preco": number, "desconto"?: number, "categoria"?: "Alimentos"|"Bebidas"|"Limpeza"|"Higiene", "unidade"?: "un"|"kg"|"g"|"L"|"ml"|"pct"|"cx" }.',
            ].join("\n"),
          },
          {
            type: "image_url",
            image_url: { url: dataUri },
          },
        ],
      },
    ],
    temperature: 0.1,
    repeat_penalty: 1.1,
    max_tokens: 2048,
    reasoning_budget: 0,
    chat_template_kwargs: { enable_thinking: false },
  };

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    if (!response.ok) {
      const erroTexto = await response.text().catch(() => "");
      throw new AppError(
        `Falha ao consultar llama-server multimodal (${response.status}): ${erroTexto.slice(0, 200)}`,
        502
      );
    }

    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };

    const conteudoBruto = data.choices?.[0]?.message?.content ?? "";
    const jsonLimpo = limparRespostaJson(conteudoBruto);

    let listaBruta: unknown;
    try {
      listaBruta = JSON.parse(jsonLimpo);
    } catch {
      return [];
    }

    if (!Array.isArray(listaBruta)) {
      return [];
    }

    const validas: OfertaColetada[] = [];

    for (const item of listaBruta) {
      if (!item || typeof item !== "object") continue;
      const rec = item as Record<string, unknown>;
      const nome = typeof rec.nome === "string" ? rec.nome.trim() : "";

      const precoNum =
        typeof rec.preco === "number"
          ? rec.preco
          : typeof rec.preco === "string"
            ? Number(rec.preco.replace(/R\$/gi, "").replace(/\s+/g, "").replace(",", "."))
            : NaN;

      const descontoNum =
        typeof rec.desconto === "number"
          ? rec.desconto
          : typeof rec.desconto === "string"
            ? Number(rec.desconto.replace(/%/g, "").replace(",", "."))
            : 0;

      const candidato = {
        nome,
        descricao: typeof rec.descricao === "string" ? rec.descricao.trim().slice(0, 500) : undefined,
        marca: typeof rec.marca === "string" ? rec.marca.trim() : undefined,
        unidade: typeof rec.unidade === "string" ? rec.unidade : inferirUnidade(nome),
        preco: precoNum,
        desconto: Number.isFinite(descontoNum) ? descontoNum : 0,
        categoria: inferirCategoria(
          nome,
          typeof rec.categoria === "string" ? rec.categoria : undefined
        ),
        mercado: nomeMercado,
        codigoBarras: typeof rec.codigoBarras === "string" ? rec.codigoBarras.trim() : undefined,
      };

      const parsed = criarProdutoSchema.safeParse(candidato);
      if (!parsed.success) continue;

      validas.push({
        nome: parsed.data.nome,
        descricao: parsed.data.descricao,
        marca: parsed.data.marca,
        unidade: parsed.data.unidade,
        preco: parsed.data.preco,
        desconto: parsed.data.desconto,
        categoria: parsed.data.categoria,
        mercado: nomeMercado,
        codigoBarras: parsed.data.codigoBarras || undefined,
      });
    }

    return validas;
  } finally {
    clearTimeout(timeoutId);
  }
}
