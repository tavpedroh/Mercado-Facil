import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useLocation } from "react-router";
import Header from "../../components/Header/Header";
import VitrineDestaques from "../../components/VitrineDestaques/VitrineDestaques";
import Filtros, { type EstadoFiltros } from "../../components/Filtros/Filtros";
import ComparadorOfertas from "../../components/ComparadorOfertas/ComparadorOfertas";
import ListaProdutosPorCategoria from "../../components/ListaProdutosPorCategoria/ListaProdutosPorCategoria";
import DetalhamentoProduto from "../../components/DetalhamentoProduto/DetalhamentoProduto";
import MapaMercados, { type MercadoNoMapa } from "../../components/MapaMercados/MapaMercados";
import {
  buscarCoordenadaMercado,
  COORDENADAS_PADRAO,
  MERCADOS as MERCADOS_PADRAO,
} from "../../constants/mercados";
import { useFavoritos } from "../../context/FavoritosContext";
import {
  atualizarAlerta,
  cadastrarAlerta,
  listarAlertas,
  listarAlertasDisparados,
  listarCategorias,
  listarMercados,
  listarProdutos,
  obterResumoEstatisticas,
  removerAlerta,
} from "../../services/api";
import type {
  AlertaDisparado,
  AlertaPreco,
  Categoria,
  Coordenadas,
  Mercado,
  Produto,
  ResumoEstatisticas,
} from "../../types/produto";
import {
  construirMapaComparacoes,
  formatarMoeda,
} from "../../utils/comparador";
import { filtrarEOrdenarOfertas } from "../../utils/filtrosOfertas";
import {
  carregarCidadeSalva,
  filtrarProdutosPorCidade,
  obterMercadosDaCidade,
  salvarCidade,
} from "../../utils/seletorCidade";
import "./Folheto.css";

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

function extrairCoordenadasMercado(mercado: Mercado): Coordenadas | undefined {
  if (mercado.coordenadas) {
    return mercado.coordenadas;
  }
  const coords = mercado.localizacao?.coordinates;
  if (Array.isArray(coords) && coords.length === 2) {
    return { lng: coords[0], lat: coords[1] };
  }
  return undefined;
}

function Folheto() {
  const { hash } = useLocation();
  const { favoritosIds, totalFavoritos } = useFavoritos();
  const [produtos, setProdutos] = useState<Produto[]>([]);
  const [mercadosApi, setMercadosApi] = useState<Mercado[]>([]);
  const [categoriasApi, setCategoriasApi] = useState<Categoria[]>([]);
  const [estatisticas, setEstatisticas] = useState<ResumoEstatisticas | null>(null);
  const [alertas, setAlertas] = useState<AlertaPreco[]>([]);
  const [alertasDisparados, setAlertasDisparados] = useState<AlertaDisparado[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [filtros, setFiltros] = useState<EstadoFiltros>(() => ({
    ...FILTROS_INICIAIS,
    cidade: carregarCidadeSalva() ?? "",
  }));
  const [produtoDetalhe, setProdutoDetalhe] = useState<Produto | null>(null);

  const [alertaTermo, setAlertaTermo] = useState("");
  const [alertaPreco, setAlertaPreco] = useState("");
  const [salvandoAlerta, setSalvandoAlerta] = useState(false);
  const [feedbackAlerta, setFeedbackAlerta] = useState<string | null>(null);
  const [abaPainel, setAbaPainel] = useState<"resumo" | "comparador">("resumo");

  const carregarDados = useCallback(async (signal?: AbortSignal) => {
    setCarregando(true);
    setErro(null);
    try {
      const [dadosProdutos, dadosMercados, dadosCategorias, dadosStats, dadosAlertas, listaAlertas] =
        await Promise.all([
          listarProdutos({ limit: 100 }, signal),
          listarMercados(signal).catch(() => [] as Mercado[]),
          listarCategorias(signal).catch(() => [] as Categoria[]),
          obterResumoEstatisticas(signal).catch(() => null),
          listarAlertasDisparados(signal).catch(() => [] as AlertaDisparado[]),
          listarAlertas(signal).catch(() => [] as AlertaPreco[]),
        ]);
      setProdutos(dadosProdutos);
      setMercadosApi(dadosMercados);
      setCategoriasApi(dadosCategorias);
      setEstatisticas(dadosStats);
      setAlertasDisparados(dadosAlertas);
      setAlertas(listaAlertas);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return;
      }
      setErro(
        err instanceof Error
          ? err.message
          : "Não foi possível carregar as ofertas. Verifique se a API está rodando."
      );
    } finally {
      if (!signal?.aborted) {
        setCarregando(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void carregarDados(controller.signal);
    return () => controller.abort();
  }, [carregarDados]);

  useEffect(() => {
    if (hash === "#mapa") {
      document.getElementById("mapa")?.scrollIntoView({ behavior: "smooth" });
    }
  }, [hash]);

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

  const mercadosNoMapa = useMemo<MercadoNoMapa[]>(() => {
    return mercadosDisponiveis
      .map((nome) => {
        const infoApi = mercadosApi.find((m) => m.nome === nome);
        const coordenadas =
          (infoApi ? extrairCoordenadasMercado(infoApi) : undefined) ??
          buscarCoordenadaMercado(nome);

        if (!coordenadas) return null;

        const ofertasDoMercado = produtos.filter((p) => p.mercado === nome);
        const maiorDesconto = ofertasDoMercado.reduce(
          (max, p) => Math.max(max, p.desconto ?? 0),
          0
        );

        return {
          nome,
          coordenadas,
          endereco: infoApi?.endereco,
          horarioFuncionamento: infoApi?.horarioFuncionamento,
          totalOfertas: ofertasDoMercado.length,
          maiorDesconto,
        } as MercadoNoMapa;
      })
      .filter((m): m is MercadoNoMapa => m !== null);
  }, [mercadosDisponiveis, mercadosApi, produtos]);

  const coordenadasFoco = useMemo<Coordenadas>(() => {
    if (!filtros.mercado) {
      return mercadosNoMapa[0]?.coordenadas ?? COORDENADAS_PADRAO;
    }
    const encontrado = mercadosNoMapa.find((m) => m.nome === filtros.mercado);
    return encontrado?.coordenadas ?? COORDENADAS_PADRAO;
  }, [filtros.mercado, mercadosNoMapa]);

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

  const handleSelecionarMercadoNoMapa = useCallback((nomeMercado: string) => {
    setFiltros((prev) => ({ ...prev, mercado: nomeMercado }));
  }, []);

  const handleCriarAlerta = async (e: FormEvent) => {
    e.preventDefault();
    const precoAlvo = Number(alertaPreco);
    if (alertaTermo.trim().length < 2 || Number.isNaN(precoAlvo) || precoAlvo <= 0) {
      setFeedbackAlerta("Informe o nome do produto e um preço-alvo válido.");
      return;
    }

    setSalvandoAlerta(true);
    setFeedbackAlerta(null);
    try {
      await cadastrarAlerta({
        termoProduto: alertaTermo.trim(),
        precoAlvo,
      });
      setAlertaTermo("");
      setAlertaPreco("");
      const [atualizados, listaAtualizada] = await Promise.all([
        listarAlertasDisparados().catch(() => alertasDisparados),
        listarAlertas().catch(() => alertas),
      ]);
      setAlertasDisparados(atualizados);
      setAlertas(listaAtualizada);
      setFeedbackAlerta("Alerta de preço-alvo salvo com sucesso!");
    } catch (err) {
      setFeedbackAlerta(err instanceof Error ? err.message : "Erro ao salvar alerta.");
    } finally {
      setSalvandoAlerta(false);
    }
  };

  const handleAlternarAlerta = async (alerta: AlertaPreco) => {
    try {
      const atualizado = await atualizarAlerta(alerta._id, { ativo: !alerta.ativo });
      setAlertas((prev) => prev.map((a) => (a._id === alerta._id ? atualizado : a)));
      const disparados = await listarAlertasDisparados().catch(() => alertasDisparados);
      setAlertasDisparados(disparados);
    } catch {
      setFeedbackAlerta("Não foi possível atualizar o status do alerta.");
    }
  };

  const handleRemoverAlerta = async (id: string) => {
    try {
      await removerAlerta(id);
      setAlertas((prev) => prev.filter((a) => a._id !== id));
      setAlertasDisparados((prev) => prev.filter((d) => d.alerta._id !== id));
    } catch {
      setFeedbackAlerta("Não foi possível remover o alerta.");
    }
  };

  const mercadoDestaque = estatisticas?.rankingMercados[0];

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
        {carregando ? (
          <p className="estado-mensagem">Carregando ofertas...</p>
        ) : erro ? (
          <div className="estado-erro" role="alert">
            <p>{erro}</p>
            <button type="button" onClick={() => void carregarDados()}>
              Tentar novamente
            </button>
          </div>
        ) : (
          <>
            {(estatisticas || alertasDisparados.length > 0 || (!filtros.mercado && comparacoes.size > 0)) && (
              <section className="painel-insights" aria-label="Resumo de economia, alertas e comparador">
                <div className="painel-abas" role="tablist">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={abaPainel === "resumo"}
                    className={`aba-btn ${abaPainel === "resumo" ? "ativa" : ""}`}
                    onClick={() => setAbaPainel("resumo")}
                  >
                    Resumo & Alertas
                  </button>
                  {!filtros.mercado && comparacoes.size > 0 && (
                    <button
                      type="button"
                      role="tab"
                      aria-selected={abaPainel === "comparador"}
                      className={`aba-btn ${abaPainel === "comparador" ? "ativa" : ""}`}
                      onClick={() => setAbaPainel("comparador")}
                    >
                      Comparador de Preços ({comparacoes.size})
                    </button>
                  )}
                </div>

                {abaPainel === "resumo" ? (
                  <>
                    {estatisticas && (
                      <div className="insights-metricas">
                        <div className="metrica-card">
                          <span>Ofertas ativas</span>
                          <strong>{estatisticas.totalOfertasAtivas}</strong>
                        </div>
                        <div className="metrica-card">
                          <span>Desconto médio</span>
                          <strong>{estatisticas.descontoMedio}%</strong>
                        </div>
                        {mercadoDestaque && (
                          <div className="metrica-card">
                            <span>Destaque em descontos</span>
                            <strong>{mercadoDestaque.mercado}</strong>
                          </div>
                        )}
                        <div className="metrica-card">
                          <span>Alertas atingidos</span>
                          <strong>{alertasDisparados.length}</strong>
                        </div>
                      </div>
                    )}

                    {alertasDisparados.length > 0 && (
                      <div className="alertas-disparados-box">
                        <strong>Alertas de preço atingidos:</strong>
                        <ul>
                          {alertasDisparados.slice(0, 3).map((item) => (
                            <li key={item.alerta._id}>
                              <span>
                                {item.alerta.termoProduto} (alvo{" "}
                                {formatarMoeda(item.alerta.precoAlvo)})
                              </span>
                              <strong>
                                Melhor oferta: {formatarMoeda(item.melhorPreco)}
                              </strong>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    <form className="form-alerta-rapido" onSubmit={(e) => void handleCriarAlerta(e)}>
                      <span>Criar alerta de preço-alvo:</span>
                      <input
                        type="text"
                        placeholder="Ex.: Arroz 5kg"
                        value={alertaTermo}
                        onChange={(e) => setAlertaTermo(e.target.value)}
                        aria-label="Produto para alerta de preço"
                      />
                      <input
                        type="number"
                        min="0.01"
                        step="0.01"
                        placeholder="Preço-alvo R$"
                        value={alertaPreco}
                        onChange={(e) => setAlertaPreco(e.target.value)}
                        aria-label="Preço-alvo em reais"
                      />
                      <button type="submit" disabled={salvandoAlerta}>
                        {salvandoAlerta ? "Salvando..." : "Criar alerta"}
                      </button>
                      {feedbackAlerta && <small className="feedback-alerta">{feedbackAlerta}</small>}
                    </form>

                    {alertas.length > 0 && (
                      <div className="lista-alertas-gerenciar">
                        <strong>Meus alertas ({alertas.length}):</strong>
                        <ul>
                          {alertas.map((alerta) => (
                            <li
                              key={alerta._id}
                              className={alerta.ativo ? "" : "alerta-pausado"}
                            >
                              <span>
                                {alerta.termoProduto} ≤{" "}
                                <strong>{formatarMoeda(alerta.precoAlvo)}</strong>
                                {!alerta.ativo ? " (pausado)" : ""}
                              </span>
                              <div className="alerta-acoes">
                                <button
                                  type="button"
                                  className="btn-alerta-sec"
                                  onClick={() => void handleAlternarAlerta(alerta)}
                                >
                                  {alerta.ativo ? "Pausar" : "Reativar"}
                                </button>
                                <button
                                  type="button"
                                  className="btn-alerta-del"
                                  onClick={() => void handleRemoverAlerta(alerta._id)}
                                >
                                  Excluir
                                </button>
                              </div>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="painel-comparador-embutido">
                    <ComparadorOfertas comparacoes={Array.from(comparacoes.values())} />
                  </div>
                )}
              </section>
            )}

            {!filtros.busca &&
              !filtros.categoria &&
              !filtros.mercado &&
              !filtros.apenasFavoritos && (
                <VitrineDestaques
                  produtos={produtosDaCidade}
                  comparacoes={comparacoes}
                  aoSelecionarProduto={setProdutoDetalhe}
                />
              )}

            <ListaProdutosPorCategoria
              produtos={produtosFiltrados}
              categorias={categorias}
              categoriaFiltrada={filtros.categoria || null}
              comparacoes={comparacoes}
              agruparSemelhantes={filtros.agruparSemelhantes}
              limitePorCategoria={
                !filtros.busca && !filtros.categoria && !filtros.mercado ? 4 : undefined
              }
              limiteCategorias={
                !filtros.busca && !filtros.categoria && !filtros.mercado ? 3 : undefined
              }
              aoSelecionarProduto={setProdutoDetalhe}
            />

            {produtosFiltrados.length > 0 && (
              <div className="secao-ver-todos">
                <p>
                  Exibindo uma seleção rápida na página inicial. Confira o catálogo completo com
                  todos os {produtosFiltrados.length} produtos disponíveis.
                </p>
                <Link to="/produtos" className="btn-ver-todos">
                  Ver todos os produtos ({produtosFiltrados.length}) →
                </Link>
              </div>
            )}
          </>
        )}
      </main>

      <MapaMercados
        mercados={mercadosNoMapa}
        coordenadasFoco={coordenadasFoco}
        mercadoSelecionado={filtros.mercado || null}
        onSelecionarMercado={handleSelecionarMercadoNoMapa}
      />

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

export default Folheto;
