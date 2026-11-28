import type { Produto as ProdutoType } from "../../types/produto";
import {
  agruparProdutosSemelhantes,
  gerarChaveComparacao,
  type ComparacaoOferta,
} from "../../utils/comparador";
import Produto from "../Produto/Produto";
import "./ListaProdutosPorCategoria.css";

interface ListaProdutosPorCategoriaProps {
  produtos: ProdutoType[];
  categorias: string[];
  categoriaFiltrada: string | null;
  comparacoes?: Map<string, ComparacaoOferta>;
  agruparSemelhantes?: boolean;
  aoSelecionarProduto?: (produto: ProdutoType) => void;
}

const ListaProdutosPorCategoria = ({
  produtos,
  categorias,
  categoriaFiltrada,
  comparacoes,
  agruparSemelhantes = false,
  aoSelecionarProduto,
}: ListaProdutosPorCategoriaProps) => {
  const categoriasParaExibir = categoriaFiltrada ? [categoriaFiltrada] : categorias;
  
  const secoesVisiveis = categoriasParaExibir
    .map((categoria) => ({
      categoria,
      itens: produtos.filter((p) => (p.categoria || "Sem categoria") === categoria),
    }))
    .filter((secao) => secao.itens.length > 0);

  if (secoesVisiveis.length === 0) {
    return (
      <div className="lista-categorias">
        <p className="estado-vazio">Nenhum produto encontrado para os filtros selecionados.</p>
      </div>
    );
  }

  return (
    <div className="lista-categorias">
      {secoesVisiveis.map(({ categoria, itens }) => {
        const totalItens = itens.length;
        const grupos = agruparSemelhantes ? agruparProdutosSemelhantes(itens) : null;
        const cardsVisiveis = grupos ? grupos.length : totalItens;

        // Regra: 6 ou mais cards visíveis -> classe 'duas-linhas'
        const useDuasLinhas = cardsVisiveis >= 6;

        return (
          <section key={categoria} className="categoria">
            <h2>{categoria} ({totalItens})</h2>
            <div className={`produtos-horizontal ${useDuasLinhas ? "duas-linhas" : ""}`}>
              {grupos
                ? grupos.map((grupo, index) => (
                    <Produto
                      key={grupo.principal._id ?? `${grupo.chave}-${index}`}
                      produto={grupo.principal}
                      comparacao={comparacoes?.get(gerarChaveComparacao(grupo.principal))}
                      quantidadeSemelhantes={grupo.ofertas.length}
                      aoSelecionar={aoSelecionarProduto}
                    />
                  ))
                : itens.map((produto, index) => (
                    <Produto
                      key={produto._id ?? `${produto.nome}-${produto.mercado}-${index}`}
                      produto={produto}
                      comparacao={comparacoes?.get(gerarChaveComparacao(produto))}
                      aoSelecionar={aoSelecionarProduto}
                    />
                  ))}
            </div>
          </section>
        );
      })}
    </div>
  );
};

export default ListaProdutosPorCategoria;
