import { useEffect, useState, type ChangeEvent } from "react";
import Select from "../Select/Select";
import { MERCADOS as MERCADOS_PADRAO } from "../../constants/mercados";
import {
  cadastrarProduto,
  extrairProdutosDeEncarte,
  listarMercados,
  type OfertaExtraidaEncarte,
} from "../../services/api";
import type { Mercado } from "../../types/produto";
import { formatarMoeda } from "../../utils/comparador";
import { converterImagemParaDataUrl } from "../../utils/imagemUpload";
import "./FormularioCadastro.css";

interface ItemRevisao extends OfertaExtraidaEncarte {
  selecionado: boolean;
}

const ImportadorEncarte = () => {
  const [mercadosApi, setMercadosApi] = useState<Mercado[]>([]);
  const [mercado, setMercado] = useState("");
  const [imagemBase64, setImagemBase64] = useState("");
  const [processandoImagem, setProcessandoImagem] = useState(false);
  const [extraindo, setExtraindo] = useState(false);
  const [salvandoLote, setSalvandoLote] = useState(false);
  const [itens, setItens] = useState<ItemRevisao[]>([]);
  const [feedback, setFeedback] = useState<{ tipo: "sucesso" | "erro"; mensagem: string } | null>(
    null
  );

  useEffect(() => {
    const controller = new AbortController();
    listarMercados(controller.signal)
      .then((m) => {
        if (!controller.signal.aborted) setMercadosApi(m);
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  const opcoesMercados = Array.from(
    new Set([...mercadosApi.map((m) => m.nome), ...MERCADOS_PADRAO])
  );

  const handleSelecionarEncarte = async (e: ChangeEvent<HTMLInputElement>) => {
    const arquivo = e.target.files?.[0];
    if (!arquivo) return;
    setFeedback(null);
    setProcessandoImagem(true);
    try {
      const dataUrl = await converterImagemParaDataUrl(arquivo, 1200, 0.82);
      setImagemBase64(dataUrl);
      setItens([]);
    } catch (error) {
      setFeedback({
        tipo: "erro",
        mensagem: error instanceof Error ? error.message : "Erro ao processar imagem do encarte.",
      });
    } finally {
      setProcessandoImagem(false);
      e.target.value = "";
    }
  };

  const handleExtrair = async () => {
    setFeedback(null);
    if (!mercado) {
      setFeedback({ tipo: "erro", mensagem: "Selecione o mercado do encarte antes de extrair." });
      return;
    }
    if (!imagemBase64) {
      setFeedback({ tipo: "erro", mensagem: "Envie uma imagem de encarte primeiro." });
      return;
    }

    setExtraindo(true);
    try {
      const resposta = await extrairProdutosDeEncarte({ mercado, imagemBase64 });
      if (resposta.ofertas.length === 0) {
        setFeedback({
          tipo: "erro",
          mensagem: "Nenhum produto reconhecido na imagem. Tente uma foto mais nítida do encarte.",
        });
        setItens([]);
        return;
      }
      setItens(resposta.ofertas.map((o) => ({ ...o, selecionado: true })));
      setFeedback({
        tipo: "sucesso",
        mensagem: `${resposta.ofertas.length} produto(s) extraído(s) do encarte! Revise e clique em Cadastrar em lote.`,
      });
    } catch (error) {
      setFeedback({
        tipo: "erro",
        mensagem:
          error instanceof Error
            ? error.message
            : "Falha ao extrair encarte. Suba a IA local com visão (npm run ai:server:vision).",
      });
    } finally {
      setExtraindo(false);
    }
  };

  const handleToggleItem = (index: number) => {
    setItens((prev) =>
      prev.map((item, i) => (i === index ? { ...item, selecionado: !item.selecionado } : item))
    );
  };

  const handleCadastrarLote = async () => {
    const selecionados = itens.filter((i) => i.selecionado);
    if (selecionados.length === 0) {
      setFeedback({ tipo: "erro", mensagem: "Selecione ao menos 1 produto para cadastrar." });
      return;
    }

    const mercadoVinculado = mercadosApi.find((m) => m.nome === mercado);
    setSalvandoLote(true);
    setFeedback(null);
    let salvos = 0;
    let falhas = 0;

    for (const item of selecionados) {
      try {
        await cadastrarProduto({
          nome: item.nome,
          marca: item.marca,
          descricao: item.descricao,
          unidade: item.unidade ?? "un",
          preco: item.preco,
          desconto: item.desconto ?? 0,
          categoria: item.categoria || "Mercearia",
          mercado: item.mercado || mercado,
          mercadoId: mercadoVinculado?._id,
          validadeOferta: item.validadeOferta,
        });
        salvos += 1;
      } catch {
        falhas += 1;
      }
    }

    setSalvandoLote(false);
    if (falhas === 0) {
      setFeedback({
        tipo: "sucesso",
        mensagem: `${salvos} produto(s) do encarte cadastrado(s) com sucesso!`,
      });
      setItens([]);
      setImagemBase64("");
    } else {
      setFeedback({
        tipo: "erro",
        mensagem: `${salvos} cadastrado(s), mas ${falhas} falharam na validação.`,
      });
    }
  };

  const qtdSelecionados = itens.filter((i) => i.selecionado).length;

  return (
    <section className="formulario-cadastro" aria-label="Importar produtos por imagem de encarte">
      <h2>Importar Produtos por Imagem de Encarte (IA Local)</h2>
      <p style={{ marginTop: 0, fontSize: "0.9rem", color: "var(--cor-texto-suave)" }}>
        Envie a foto de um folheto/encarte para extrair vários produtos automaticamente (requer IA
        local com visão: <code>npm run ai:server:vision</code>).
      </p>

      {feedback && (
        <div
          className={`feedback feedback-${feedback.tipo}`}
          role={feedback.tipo === "erro" ? "alert" : "status"}
        >
          {feedback.mensagem}
        </div>
      )}

      <Select
        label="Mercado do Encarte"
        name="mercadoEncarte"
        options={opcoesMercados}
        value={mercado}
        onChange={(e) => setMercado(e.target.value)}
      />

      <div className="campo-imagem-grupo">
        <label className="input-file-label">
          <span>
            {processandoImagem ? "Processando imagem..." : "Selecionar imagem de encarte (PNG/JPG/WebP)"}
          </span>
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleSelecionarEncarte}
            disabled={processandoImagem || extraindo}
          />
        </label>

        {imagemBase64 && (
          <div className="preview-imagem-box">
            <img src={imagemBase64} alt="Prévia do encarte" className="preview-imagem" />
            <button
              type="button"
              className="btn-remover-imagem"
              onClick={() => {
                setImagemBase64("");
                setItens([]);
              }}
            >
              Remover encarte
            </button>
          </div>
        )}
      </div>

      <button
        type="button"
        className="btn-primario-cadastro"
        onClick={() => void handleExtrair()}
        disabled={extraindo || processandoImagem || !imagemBase64 || !mercado}
      >
        {extraindo ? "Extraindo ofertas do encarte..." : "Extrair Produtos do Encarte"}
      </button>

      {itens.length > 0 && (
        <div style={{ marginTop: "1rem", display: "flex", flexDirection: "column", gap: "0.5rem" }}>
          <strong>Produtos detectados ({qtdSelecionados} selecionados):</strong>
          {itens.map((item, idx) => (
            <label
              key={`${item.nome}-${idx}`}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "0.5rem",
                padding: "0.55rem 0.75rem",
                borderRadius: "8px",
                border: "1px solid var(--cor-borda)",
                backgroundColor: "var(--cor-fundo)",
                fontSize: "0.9rem",
              }}
            >
              <span style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem" }}>
                <input
                  type="checkbox"
                  checked={item.selecionado}
                  onChange={() => handleToggleItem(idx)}
                />
                <span>
                  <strong>{item.nome}</strong> • {item.categoria}
                </span>
              </span>
              <strong>{formatarMoeda(item.preco)}</strong>
            </label>
          ))}

          <button
            type="button"
            className="btn-primario-cadastro"
            onClick={() => void handleCadastrarLote()}
            disabled={salvandoLote || qtdSelecionados === 0}
          >
            {salvandoLote
              ? "Cadastrando lote..."
              : `Cadastrar ${qtdSelecionados} produto(s) selecionado(s)`}
          </button>
        </div>
      )}
    </section>
  );
};

export default ImportadorEncarte;
