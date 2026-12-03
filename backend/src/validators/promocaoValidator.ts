import { z } from "zod";

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})?)?$/;

export function isDataIsoValida(valor: string): boolean {
  if (!ISO_DATE_REGEX.test(valor)) return false;
  return !Number.isNaN(new Date(valor).getTime());
}

export const registroPrecoSchema = z.object({
  preco: z
    .number()
    .finite("Preço do histórico deve ser um número finito.")
    .positive("Preço do histórico deve ser maior que zero.")
    .max(100000, "Preço do histórico excede o limite permitido."),
  desconto: z
    .number()
    .finite("Desconto do histórico deve ser um número finito.")
    .min(0, "Desconto não pode ser negativo.")
    .max(100, "Desconto não pode exceder 100%.")
    .optional(),
  data: z.union([
    z
      .string()
      .trim()
      .refine(isDataIsoValida, "Data do histórico deve estar em formato ISO válido (YYYY-MM-DD ou ISO 8601)."),
    z.date(),
  ]),
});

export const analisarPromocaoSchema = z.object({
  precoAtual: z
    .number()
    .finite("Preço atual deve ser um número finito.")
    .positive("Preço atual deve ser maior que zero.")
    .max(100000, "Preço atual excede o limite permitido."),
  descontoAnunciado: z
    .number()
    .finite("Desconto anunciado deve ser um número finito.")
    .min(0, "Desconto anunciado não pode ser negativo.")
    .max(100, "Desconto anunciado não pode exceder 100%.")
    .optional()
    .default(0),
  historico: z
    .array(registroPrecoSchema)
    .max(365, "Histórico limitado a no máximo 365 registros.")
    .optional()
    .default([]),
});

export type AnalisarPromocaoInput = z.infer<typeof analisarPromocaoSchema>;
