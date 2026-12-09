export interface RegistroPreco {
  preco: number;
  desconto?: number;
  data: string | Date;
}

/**
 * Calcula o preço efetivo aplicando um desconto percentual sobre o preço base.
 * @param preco Preço base do produto.
 * @param desconto Desconto em porcentagem (ex: 10 para 10%).
 * @returns Preço final arredondado para 2 casas decimais.
 */
export function calcularPrecoEfetivo(preco: number, desconto?: number): number {
  const valorDesconto = typeof desconto === "number" && desconto > 0 ? desconto : 0;
  return Number((preco - (preco * valorDesconto) / 100).toFixed(2));
}

/**
 * Calcula um resumo estatístico de uma lista de registros de preços.
 * @param registros Lista de objetos contendo histórico de preços e descontos.
 * @returns Objeto com quantidade, menorPreco, maiorPreco, precoMedio e ultimoPreco.
 */
export function calcularResumoHistorico(registros: RegistroPreco[]): {
  quantidade: number;
  menorPreco: number;
  maiorPreco: number;
  precoMedio: number;
  ultimoPreco: number;
} {
  if (registros.length === 0) {
    return {
      quantidade: 0,
      menorPreco: 0,
      maiorPreco: 0,
      precoMedio: 0,
      ultimoPreco: 0,
    };
  }

  const valores = registros.map((r) => calcularPrecoEfetivo(r.preco, r.desconto));
  
  let menor = Infinity;
  let maior = -Infinity;
  let soma = 0;
  let ultimo = valores[registros.length - 1];

  for (const valor of valores) {
    if (valor < menor) menor = valor;
    if (valor > maior) maior = valor;
    soma += valor;
  }

  return {
    quantidade: registros.length,
    menorPreco: Number(menor.toFixed(2)),
    maiorPreco: Number(maior.toFixed(2)),
    precoMedio: Number((soma / valores.length).toFixed(2)),
    ultimoPreco: Number(ultimo.toFixed(2)),
  };
}

/**
 * Analisa a variação de preço entre o preço atual e o histórico.
 * @param precoAtual Preço base do produto no momento da análise.
 * @param historico Lista de registros históricos para cálculo da média.
 * @returns Objeto com variacaoPercentual, tendencia e abaixoDaMedia.
 */
export function analisarVariacaoPreco(
  precoAtual: number,
  historico: RegistroPreco[]
): {
  variacaoPercentual: number;
  tendencia: "queda" | "alta" | "estavel";
  abaixoDaMedia: boolean;
} {
  const resumo = calcularResumoHistorico(historico);
  
  // Se não houver histórico, consideramos que o preço atual é a base (0% variação)
  if (resumo.quantidade === 0) {
    return {
      variacaoPercentual: 0,
      tendencia: "estavel",
      abaixoDaMedia: false,
    };
  }

  const precoMedioHistorico = resumo.precoMedio;
  
  // Evita divisão por zero caso o preço médio seja 0
  if (precoMedioHistorico === 0) {
    return {
      variacaoPercentual: 0,
      tendencia: "estavel",
      abaixoDaMedia: false,
    };
  }

  const variacao = ((precoAtual - precoMedioHistorico) / precoMedioHistorico) * 100;
  
  let tendencia: "queda" | "alta" | "estavel";
  if (Math.abs(variacao) < 1) {
    tendencia = "estavel";
  } else if (variacao > 0) {
    tendencia = "alta";
  } else {
    tendencia = "queda";
  }

  return {
    variacaoPercentual: Number(variacao.toFixed(2)),
    tendencia,
    abaixoDaMedia: precoAtual < resumo.precoMedio,
  };
}

/**
 * Detecta se uma promoção anunciada é falsa comparando o preço efetivo atual com a média histórica.
 * @param precoAtual Preço base do produto.
 * @param descontoAnunciado Desconto que está sendo oferecido na promoção.
 * @param historico Histórico de preços para comparação.
 * @returns Objeto indicando se há suspeita e o motivo, além da média histórica.
 */
export function detectarFalsaPromocao(
  precoAtual: number,
  descontoAnunciado: number,
  historico: RegistroPreco[]
): {
  suspeita: boolean;
  motivo: string;
  precoMedioHistorico: number;
} {
  const resumo = calcularResumoHistorico(historico);
  
  // Se não há histórico ou não há desconto anunciado, não é falsa promoção por falta de dados para comparar
  if (resumo.quantidade === 0 || descontoAnunciado <= 0) {
    return {
      suspeita: false,
      motivo: "Sem histórico suficiente ou sem desconto aplicado.",
      precoMedioHistorico: resumo.precoMedio,
    };
  }

  const precoEfetivoAtual = calcularPrecoEfetivo(precoAtual, descontoAnunciado);
  
  // Regra: Preço efetivo atual > Média Histórica * 1.05 (5% acima da média)
  const limiarSuperior = resumo.precoMedio * 1.05;

  if (precoEfetivoAtual > limiarSuperior) {
    return {
      suspeita: true,
      motivo: `Preço efetivo atual (${precoEfetivoAtual.toFixed(2)}) está acima de 5% da média histórica (${limiarSuperior.toFixed(2)}).`,
      precoMedioHistorico: resumo.precoMedio,
    };
  }

  return {
    suspeita: false,
    motivo: "Preço efetivo atual está dentro da margem aceitável em relação à média histórica.",
    precoMedioHistorico: resumo.precoMedio,
  };
}


/**
 * Anexa um novo snapshot de preço/desconto ao histórico, evitando duplicatas consecutivas
 * idênticas e limitando o array aos últimos `limite` registros (padrão 30).
 */
export function anexarSnapshotHistorico(
  historicoAtual: RegistroPreco[] | undefined,
  novo: { preco: number; desconto?: number; data?: string | Date },
  limite = 30
): RegistroPreco[] {
  const base = Array.isArray(historicoAtual) ? [...historicoAtual] : [];
  const descontoNovo = typeof novo.desconto === "number" && novo.desconto > 0 ? novo.desconto : 0;
  const ultimo = base[base.length - 1];

  if (ultimo) {
    const descontoUltimo =
      typeof ultimo.desconto === "number" && ultimo.desconto > 0 ? ultimo.desconto : 0;
    if (ultimo.preco === novo.preco && descontoUltimo === descontoNovo) {
      return base.slice(-limite);
    }
  }

  base.push({
    preco: novo.preco,
    desconto: descontoNovo,
    data: novo.data ?? new Date(),
  });

  return base.slice(-limite);
}
