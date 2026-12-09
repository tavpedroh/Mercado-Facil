import { useEffect, useMemo, useState } from "react";
import type { Produto } from "../../types/produto";
import { useListaCompras } from "../../context/ListaComprasContext";
import { analisarPromocao, type AnalisarPromocaoResponse } from "../../services/api";
import {
  calcularPrecoFinal,
  formatarMoeda,
  gerarChaveComparacao,
  gerarChaveSemelhanca,
  obterIdProduto,
} from "../../utils/comparador";
import "./DetalhamentoProduto.css";

interface DetalhamentoProdutoProps {
  produto: Produto;
  todosOsProdutos: Produto[];
  aoFechar: () => void;
}

const DetalhamentoProduto = ({
  produto,
  todosOsProdutos,
  aoFechar,
}: DetalhamentoProdutoProps) => {
  const { adicionarItem } = useListaCompras();

  useEffect(() => {
    const aoPressionarEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") aoFechar();
    };
    window.addEventListener("keydown", aoPressionarEsc);
    return () => window.removeEventListener("keydown", aoPressionarEsc);
  }, [aoFechar]);

  const ofertasParaMostrar = useMemo(() => {
    const chaveProduto = gerarChaveComparacao(produto);
    const chaveSemelhanca = gerarChaveSemelhanca(produto);
    const outrasOfertas = todosOsProdutos
      .filter(
        (p) =>
          gerarChaveComparacao(p) === chaveProduto ||
          gerarChaveSemelhanca(p) === chaveSemelhanca
      )
      .sort((a, b) => calcularPrecoFinal(a) - calcularPrecoFinal(b));
    return outrasOfertas.length > 0 ? outrasOfertas : [produto];
  }, [produto, todosOsProdutos]);

  const [analise, setAnalise] = useState<AnalisarPromocaoResponse | null>(null);
  const [carregandoAnalise, setCarregandoAnalise] = useState(false);

  useEffect(() => {
    if (produto.preco <= 0 || ofertasParaMostrar.length === 0) {
      setAnalise(null);
      return;
    }

    let ativo = true;
    setCarregandoAnalise(true);
    const temHistoricoReal =
      Array.isArray(produto.historicoPrecos) && produto.historicoPrecos.length > 0;
    const historico = temHistoricoReal
      ? produto.historicoPrecos!.map((h) => ({
          preco: h.preco,
          desconto: h.desconto ?? 0,
          data: typeof h.data === "string" ? h.data.slice(0, 10) : new Date().toISOString().slice(0, 10),
        }))
      : ofertasParaMostrar.map((item) => ({
          preco: item.preco,
          desconto: item.desconto ?? 0,
          data: item.criadoEm ? String(item.criadoEm).slice(0, 10) : new Date().toISOString().slice(0, 10),
        }));

    analisarPromocao({
      precoAtual: produto.preco,
      descontoAnunciado: produto.desconto ?? 0,
      historico,
    })
      .then((res) => {
        if (ativo) setAnalise(res);
      })
      .catch(() => {
        if (ativo) setAnalise(null);
      })
      .finally(() => {
        if (ativo) setCarregandoAnalise(false);
      });

    return () => {
      ativo = false;
    };
  }, [produto, ofertasParaMostrar]);

  const menorPreco = calcularPrecoFinal(ofertasParaMostrar[0]);

  return (
    <div
      className="dialog-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="dialog-produto-titulo"
      onClick={aoFechar}
    >
      <div className="dialog-caixa" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="dialog-fechar"
          onClick={aoFechar}
          aria-label="Fechar detalhes"
        >
          &times;
        </button>

        <span className="dialog-categoria">
          {produto.categoria}
          {produto.marca ? ` • ${produto.marca}` : ""}
        </span>
        <h2 id="dialog-produto-titulo">{produto.nome}</h2>
        <p className="dialog-descricao">
          {produto.descricao || "Sem descrição disponível."}
        </p>

        {carregandoAnalise ? (
          <p className="analise-promocao-loading">Verificando histórico de preços...</p>
        ) : analise ? (
          <div
            className={`analise-promocao-box ${
              analise.falsaPromocao.suspeita ? "alerta-falsa" : "alerta-ok"
            }`}
          >
            <div className="analise-promocao-topo">
              <span
                className={
                  analise.falsaPromocao.suspeita ? "selo-falsa-promocao" : "selo-promocao-ok"
                }
              >
                {analise.falsaPromocao.suspeita
                  ? "Possível falsa promoção"
                  : "Promoção verificada"}
              </span>
              <span className="analise-variacao">
                Variação vs. média:{" "}
                <strong>
                  {analise.variacao.variacaoPercentual > 0 ? "+" : ""}
                  {analise.variacao.variacaoPercentual}%
                </strong>
              </span>
            </div>
            <p className="analise-motivo">{analise.falsaPromocao.motivo}</p>
            {analise.resumoHistorico.quantidade > 0 && (
              <div className="resumo-historico-grid" aria-label="Resumo histórico de preços">
                <div className="resumo-historico-item">
                  <span>Menor</span>
                  <strong>{formatarMoeda(analise.resumoHistorico.menorPreco)}</strong>
                </div>
                <div className="resumo-historico-item">
                  <span>Média</span>
                  <strong>{formatarMoeda(analise.resumoHistorico.precoMedio)}</strong>
                </div>
                <div className="resumo-historico-item">
                  <span>Maior</span>
                  <strong>{formatarMoeda(analise.resumoHistorico.maiorPreco)}</strong>
                </div>
              </div>
            )}
            {Array.isArray(produto.historicoPrecos) && produto.historicoPrecos.length > 0 && (
              <div className="historico-precos-bloco">
                <span className="historico-precos-titulo">
                  Histórico registrado ({produto.historicoPrecos.length} registro
                  {produto.historicoPrecos.length === 1 ? "" : "s"}):
                </span>
                <ul className="historico-precos-lista">
                  {produto.historicoPrecos.slice(-5).reverse().map((snap, idx) => {
                    const efetivo = Number(
                      (snap.preco - (snap.preco * (snap.desconto ?? 0)) / 100).toFixed(2)
                    );
                    return (
                      <li key={`${snap.data}-${idx}`}>
                        <span>{new Date(snap.data).toLocaleDateString("pt-BR")}</span>
                        <strong>{formatarMoeda(efetivo)}</strong>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>
        ) : null}

        <div className="dialog-secao-precos">
          <h3>Comparativo de Mercados</h3>
          <ul className="lista-comparativa">
            {ofertasParaMostrar.map((oferta, index) => {
              const precoFinal = calcularPrecoFinal(oferta);
              const ehMenor = precoFinal <= menorPreco;
              const temDesconto = typeof oferta.desconto === "number" && oferta.desconto > 0;

              return (
                <li
                  key={obterIdProduto(oferta) + "-" + index}
                  className={ehMenor ? "item-atual" : ""}
                >
                  <div>
                    <span className="mercado-nome">
                      {oferta.mercado}
                      {ehMenor && ofertasParaMostrar.length > 1 && (
                        <strong className="tag-melhor">(Melhor preço)</strong>
                      )}
                    </span>
                    <div className="mercado-preco">
                      {temDesconto && (
                        <span className="preco-riscado">
                          {formatarMoeda(oferta.preco)}
                        </span>
                      )}
                      <strong>{formatarMoeda(precoFinal)}</strong>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn-dialog-add"
                    onClick={() => adicionarItem(oferta)}
                  >
                    + Lista
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </div>
  );
};

export default DetalhamentoProduto;
