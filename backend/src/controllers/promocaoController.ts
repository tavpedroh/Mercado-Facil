import type { NextFunction, Request, Response } from "express";
import {
  analisarVariacaoPreco,
  calcularPrecoEfetivo,
  calcularResumoHistorico,
  detectarFalsaPromocao,
} from "../utils/historicoPrecos";
import type { AnalisarPromocaoInput } from "../validators/promocaoValidator";

export function montarAnalisePromocao(input: AnalisarPromocaoInput) {
  const desconto = input.descontoAnunciado ?? 0;
  const historico = input.historico ?? [];
  const precoEfetivoAtual = calcularPrecoEfetivo(input.precoAtual, desconto);
  const resumoHistorico = calcularResumoHistorico(historico);
  const variacao = analisarVariacaoPreco(precoEfetivoAtual, historico);
  const falsaPromocao = detectarFalsaPromocao(input.precoAtual, desconto, historico);

  return {
    precoAtual: input.precoAtual,
    descontoAnunciado: desconto,
    precoEfetivoAtual,
    resumoHistorico,
    variacao,
    falsaPromocao,
  };
}

export function analisarPromocao(req: Request, res: Response, next: NextFunction): void {
  try {
    const resultado = montarAnalisePromocao(req.body as AnalisarPromocaoInput);
    res.json(resultado);
  } catch (err) {
    next(err);
  }
}
