import { AppError } from "../../middlewares/errorHandler";
import { criarProdutoSchema } from "../../validators/produtoValidator";
import type { OfertaColetada } from "../mercadosNovaFriburgo";
import { inferirCategoria, inferirUnidade } from "./jsonLdParser";

export interface OpcoesExtratorAi {
  baseUrl: string;
  apiKey?: string;
  model?: string;
  timeoutMs?: number;
}

function limparRespostaJson(texto: string): string {
  const semThink = texto.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
  const fenceMatch = semThink.match(/```(?:json)?\s*\r?\n([\s\S]*?)```/i);
  if (fenceMatch) {
    return fenceMatch[1].trim();
  }
  return semThink;
}

export async function extrairOfertasComIaLocal(
  textoBruto: string,
  nomeMercado: string,
  opcoes: OpcoesExtratorAi
): Promise<OfertaColetada[]> {
  if (!textoBruto.trim()) {
    return [];
  }

  const { baseUrl, apiKey, model = "Qwen3.5-9B-Q4_K_M", timeoutMs = 60000 } = opcoes;
  const url = `${baseUrl.replace(/\/$/, "")}/v1/chat/completions`;

  const payload = {
    model,
    messages: [
      {
        role: "system",
        content:
          "Você é um extrator de ofertas de supermercado. Responda APENAS com um JSON array válido, sem explicações.",
      },
      {
        role: "user",
        content: [
          `Extraia as ofertas do encarte abaixo do mercado "${nomeMercado}" como um JSON array.`,
          'Cada objeto deve ter: { "nome": string, "marca"?: string, "descricao"?: string, "preco": number, "desconto"?: number, "categoria"?: "Alimentos"|"Bebidas"|"Limpeza"|"Higiene", "unidade"?: "un"|"kg"|"g"|"L"|"ml"|"pct"|"cx", "codigoBarras"?: string }.',
          "",
          "Texto do encarte:",
          textoBruto,
        ].join("\n"),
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
        `Falha ao consultar llama-server (${response.status}): ${erroTexto.slice(0, 200)}`,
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

      const candidato = {
        nome,
        descricao: typeof rec.descricao === "string" ? rec.descricao : undefined,
        marca: typeof rec.marca === "string" ? rec.marca : undefined,
        unidade: typeof rec.unidade === "string" ? rec.unidade : inferirUnidade(nome),
        preco: typeof rec.preco === "number" ? rec.preco : Number(rec.preco),
        desconto: typeof rec.desconto === "number" ? rec.desconto : 0,
        categoria: inferirCategoria(
          nome,
          typeof rec.categoria === "string" ? rec.categoria : undefined
        ),
        mercado: nomeMercado,
        codigoBarras: typeof rec.codigoBarras === "string" ? rec.codigoBarras : undefined,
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
        imagemUrl: parsed.data.imagemUrl || undefined,
        codigoBarras: parsed.data.codigoBarras || undefined,
        validadeOferta: parsed.data.validadeOferta,
      });
    }

    return validas;
  } finally {
    clearTimeout(timeoutId);
  }
}
