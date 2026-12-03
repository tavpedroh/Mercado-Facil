import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import Header from "../../components/Header/Header";
import Filtros, { type EstadoFiltros } from "../../components/Filtros/Filtros";
import ListaProdutosPorCategoria from "../../components/ListaProdutosPorCategoria/ListaProdutosPorCategoria";
import DetalhamentoProduto from "../../components/DetalhamentoProduto/DetalhamentoProduto";
import { MERCADOS as MERCADOS_PADRAO } from "../../constants/mercados";
import { useFavoritos } from "../../context/FavoritosContext";
import { listarCategorias, listarMercados, listarProdutos } from "../../services/api";
import type { Categoria, Mercado, Produto } from "../../types/produto";
import { construirMapaComparacoes } from "../../utils/comparador";
import { filtrarEOrdenarOfertas } from "../../utils/filtrosOfertas";
import {
  carregarCidadeSalva,
  filtrarProdutosPorCidade,
  obterMercadosDaCidade,
  salvarCidade,
} from "../../utils/seletorCidade";
import "../Folheto/Folheto.css";

const FILTROS_INICIAIS: EstadoFiltros = {
  busca: "",
  cidade: "",
  categoria: "",
  mercado: "",
  ordenar: "recentes",
  apenasPromocoes: false,
  apenasAtivas: false,
  apenasFavoritos: false,
  agruparSemelhantes: true,
  precoMin: "",
  precoMax: "",
};

function TodosProdutos() {
  const { favoritosIds, totalFavoritos } = useFavoritos();
  const [produtos, setProdutos] = useState<Produto[]>([]);
  const [mercadosApi, setMercadosApi] = useState<Mercado[]>([]);
  const [categoriasApi, setCategoriasApi] = useState<Categoria[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [filtros, setFiltros] = useState<EstadoFiltros>(() => ({
    ...FILTROS_INICIAIS,
    cidade: carregarCidadeSalva() ?? "",
  }));
  const [produtoDetalhe, setProdutoDetalhe] = useState<Produto | null>(null);

  const carregarDados = useCallback(async (signal?: AbortSignal) => {
    setCarregando(true);
    setErro(null);
    try {
      const [dadosProdutos, dadosMercados, dadosCategorias] = await Promise.all([
        listarProdutos({ limit: 100 }, signal),
        listarMercados(signal).catch(() => [] as Mercado[]),
        listarCategorias(signal).catch(() => [] as Categoria[]),
      ]);
      setProdutos(dadosProdutos);
      setMercadosApi(dadosMercados);
      setCategoriasApi(dadosCategorias);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setErro(err instanceof Error ? err.message : "Erro ao carregar catálogo de produtos.");
    } finally {
      if (!signal?.aborted) setCarregando(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void carregarDados(controller.signal);
    return () => controller.abort();
  }, [carregarDados]);

  const produtosDaCidade = useMemo(
    () => filtrarProdutosPorCidade(produtos, filtros.cidade || null),
    [produtos, filtros.cidade]
  );

  const comparacoes = useMemo(
    () => construirMapaComparacoes(produtosDaCidade),
    [produtosDaCidade]
  );

  const categorias = useMemo(
    () =>
      Array.from(
        new Set([
          ...categoriasApi.map((c) => c.nome),
          ...produtosDaCidade.map((p) => p.categoria || "Sem categoria"),
        ])
      ),
    [categoriasApi, produtosDaCidade]
  );

  const mercadosDisponiveis = useMemo(() => {
    if (filtros.cidade) {
      return Array.from(
        new Set([
          ...obterMercadosDaCidade(filtros.cidade),
          ...produtosDaCidade.map((p) => p.mercado),
        ])
      );
    }
    return mercadosApi.length > 0
      ? Array.from(new Set([...mercadosApi.map((m) => m.nome), ...produtos.map((p) => p.mercado)]))
      : Array.from(new Set([...MERCADOS_PADRAO, ...produtos.map((p) => p.mercado)]));
  }, [filtros.cidade, mercadosApi, produtos, produtosDaCidade]);

  const produtosFiltrados = useMemo(() => {
    const precoMinNum = filtros.precoMin.trim() !== "" ? Number(filtros.precoMin) : undefined;
    const precoMaxNum = filtros.precoMax.trim() !== "" ? Number(filtros.precoMax) : undefined;

    return filtrarEOrdenarOfertas(produtosDaCidade, {
      busca: filtros.busca,
      categoria: filtros.categoria || undefined,
      mercado: filtros.mercado || undefined,
      apenasPromocoes: filtros.apenasPromocoes,
      apenasAtivas: filtros.apenasAtivas,
      apenasFavoritos: filtros.apenasFavoritos,
      favoritosIds,
      precoMin: precoMinNum !== undefined && !Number.isNaN(precoMinNum) ? precoMinNum : undefined,
      precoMax: precoMaxNum !== undefined && !Number.isNaN(precoMaxNum) ? precoMaxNum : undefined,
      ordenar: filtros.ordenar,
    });
  }, [produtosDaCidade, filtros, favoritosIds]);

  const handleChangeFiltros = useCallback((novosFiltros: EstadoFiltros) => {
    setFiltros((prev) => {
      if (prev.cidade !== novosFiltros.cidade) {
        salvarCidade(novosFiltros.cidade || null);
      }
      return novosFiltros;
    });
  }, []);

  const handleLimparFiltros = useCallback(() => {
    salvarCidade(null);
    setFiltros(FILTROS_INICIAIS);
  }, []);

  return (
    <div className="folheto-page">
      <Header />
      <Filtros
        filtros={filtros}
        categorias={categorias}
        mercados={mercadosDisponiveis}
        totalResultados={produtosFiltrados.length}
        totalFavoritos={totalFavoritos}
        onChange={handleChangeFiltros}
        onLimpar={handleLimparFiltros}
      />

      <main className="folheto-conteudo">
        <div className="secao-ver-todos" style={{ paddingBottom: "0.25rem", paddingTop: "1rem" }}>
          <h2 style={{ margin: 0, color: "var(--cor-primaria-escura)" }}>
            Catálogo Completo de Produtos ({produtosFiltrados.length})
          </h2>
          <Link to="/" style={{ color: "var(--cor-primaria)", fontWeight: 600, textDecoration: "none" }}>
            ← Voltar para Ofertas em Destaque
          </Link>
        </div>

        {carregando ? (
          <p className="estado-mensagem">Carregando todos os produtos...</p>
        ) : erro ? (
          <div className="estado-erro" role="alert">
            <p>{erro}</p>
            <button type="button" onClick={() => void carregarDados()}>
              Tentar novamente
            </button>
          </div>
        ) : (
          <ListaProdutosPorCategoria
            produtos={produtosFiltrados}
            categorias={categorias}
            categoriaFiltrada={filtros.categoria || null}
            comparacoes={comparacoes}
            agruparSemelhantes={filtros.agruparSemelhantes}
            aoSelecionarProduto={setProdutoDetalhe}
          />
        )}
      </main>

      {produtoDetalhe && (
        <DetalhamentoProduto
          produto={produtoDetalhe}
          todosOsProdutos={produtosDaCidade}
          aoFechar={() => setProdutoDetalhe(null)}
        />
      )}
    </div>
  );
}

export default TodosProdutos;
