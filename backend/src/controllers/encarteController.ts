import type { NextFunction, Request, Response } from "express";
import { AppError } from "../middlewares/errorHandler";
import { extrairOfertasDeImagemComIaLocal } from "../scrapers/parsers/extratorImagemAi";
import type { ExtrairEncarteInput } from "../validators/produtoValidator";

export function decodificarDataUrlImagem(dataUrl: string): { buffer: Buffer; mimeType: string } {
  const match = dataUrl.match(/^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    throw new AppError("Imagem em formato data URL base64 inválido.", 400);
  }
  const mimeType = match[1] === "image/jpg" ? "image/jpeg" : match[1];
  const buffer = Buffer.from(match[2], "base64");
  if (buffer.length === 0) {
    throw new AppError("Arquivo de imagem vazio.", 400);
  }
  return { buffer, mimeType };
}

export async function extrairProdutosDoEncarte(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { mercado, imagemBase64 } = req.body as ExtrairEncarteInput;
    const { buffer, mimeType } = decodificarDataUrlImagem(imagemBase64);

    const baseUrl = process.env.LLAMA_SERVER_URL || "http://127.0.0.1:8080";
    const apiKey = process.env.LLAMA_API_KEY;
    const model = process.env.LLAMA_VISION_MODEL || "Qwen3.5-9B-Q4_K_M";

    const ofertas = await extrairOfertasDeImagemComIaLocal({ buffer, mimeType }, mercado, {
      baseUrl,
      apiKey,
      model,
      timeoutMs: 90000,
    });

    res.json({
      mercado,
      total: ofertas.length,
      ofertas,
    });
  } catch (err) {
    next(err);
  }
}
