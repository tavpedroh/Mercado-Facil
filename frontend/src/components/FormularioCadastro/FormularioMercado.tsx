import { useState, type ChangeEvent, type FormEvent } from "react";
import Input from "../Input/Input";
import Select from "../Select/Select";
import { buscarCoordenadaMercado, MERCADOS as MERCADOS_SCRAPER } from "../../constants/mercados";
import { cadastrarMercado } from "../../services/api";
import { converterImagemParaDataUrl } from "../../utils/imagemUpload";
import "./FormularioCadastro.css";

const ESTADO_INICIAL = {
  nome: "",
  endereco: "",
  telefone: "",
  horarioFuncionamento: "",
  logoUrl: "",
  lat: "",
  lng: "",
};

const FormularioMercado = () => {
  const [formData, setFormData] = useState(ESTADO_INICIAL);
  const [mercadoSugerido, setMercadoSugerido] = useState("");
  const [processandoImagem, setProcessandoImagem] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [feedback, setFeedback] = useState<{ tipo: "sucesso" | "erro"; mensagem: string } | null>(
    null
  );

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSelecionarSugestao = (e: ChangeEvent<HTMLSelectElement>) => {
    const nomeEscolhido = e.target.value;
    setMercadoSugerido(nomeEscolhido);
    if (!nomeEscolhido) return;
    const coord = buscarCoordenadaMercado(nomeEscolhido);
    setFormData((prev) => ({
      ...prev,
      nome: nomeEscolhido,
      lat: coord ? String(coord.lat) : prev.lat,
      lng: coord ? String(coord.lng) : prev.lng,
    }));
  };

  const handleArquivoLogo = async (e: ChangeEvent<HTMLInputElement>) => {
    const arquivo = e.target.files?.[0];
    if (!arquivo) return;
    setFeedback(null);
    setProcessandoImagem(true);
    try {
      const dataUrl = await converterImagemParaDataUrl(arquivo, 400, 0.8);
      setFormData((prev) => ({ ...prev, logoUrl: dataUrl }));
    } catch (error) {
      setFeedback({
        tipo: "erro",
        mensagem: error instanceof Error ? error.message : "Erro ao carregar logo.",
      });
    } finally {
      setProcessandoImagem(false);
      e.target.value = "";
    }
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFeedback(null);

    const temLat = formData.lat.trim() !== "";
    const temLng = formData.lng.trim() !== "";
    if (temLat !== temLng) {
      setFeedback({
        tipo: "erro",
        mensagem: "Informe tanto a latitude quanto a longitude, ou deixe ambas em branco.",
      });
      return;
    }

    let coordenadas: { lat: number; lng: number } | undefined;
    if (temLat && temLng) {
      const lat = Number.parseFloat(formData.lat);
      const lng = Number.parseFloat(formData.lng);
      if (Number.isNaN(lat) || Number.isNaN(lng)) {
        setFeedback({ tipo: "erro", mensagem: "Coordenadas inválidas." });
        return;
      }
      coordenadas = { lat, lng };
    }

    setEnviando(true);
    try {
      await cadastrarMercado({
        nome: formData.nome.trim(),
        endereco: formData.endereco.trim() || undefined,
        telefone: formData.telefone.trim() || undefined,
        horarioFuncionamento: formData.horarioFuncionamento.trim() || undefined,
        logoUrl: formData.logoUrl.trim() || undefined,
        coordenadas,
      });

      setFeedback({ tipo: "sucesso", mensagem: "Mercado cadastrado com sucesso!" });
      setFormData(ESTADO_INICIAL);
      setMercadoSugerido("");
    } catch (error) {
      const mensagem =
        error instanceof Error ? error.message : "Erro ao cadastrar mercado.";
      setFeedback({ tipo: "erro", mensagem });
    } finally {
      setEnviando(false);
    }
  };

  return (
    <form className="formulario-cadastro" onSubmit={handleSubmit}>
      <h2>Cadastrar Mercado</h2>

      {feedback && (
        <div
          className={`feedback feedback-${feedback.tipo}`}
          role={feedback.tipo === "erro" ? "alert" : "status"}
        >
          {feedback.mensagem}
        </div>
      )}

      <Select
        label="Preencher com mercado do scraper (opcional)"
        name="mercadoSugerido"
        options={MERCADOS_SCRAPER}
        value={mercadoSugerido}
        onChange={handleSelecionarSugestao}
      />

      <Input
        label="Nome do Mercado"
        name="nome"
        value={formData.nome}
        onChange={handleChange}
        placeholder="Ex: Supermercado Central"
        required
      />
      <Input
        label="Endereço"
        name="endereco"
        value={formData.endereco}
        onChange={handleChange}
        placeholder="Rua, número e bairro (opcional)"
      />
      <Input
        label="Telefone"
        name="telefone"
        value={formData.telefone}
        onChange={handleChange}
        placeholder="(21) 99999-9999 (opcional)"
      />
      <Input
        label="Horário de Funcionamento"
        name="horarioFuncionamento"
        value={formData.horarioFuncionamento}
        onChange={handleChange}
        placeholder="Ex: Seg a Sáb, 08h às 21h (opcional)"
      />

      <div className="campo-imagem-grupo">
        <Input
          label="Logo do Mercado (URL ou envio abaixo)"
          name="logoUrl"
          value={formData.logoUrl}
          onChange={handleChange}
          placeholder="https://... ou envie um arquivo abaixo"
        />

        <label className="input-file-label">
          <span>{processandoImagem ? "Processando logo..." : "Selecionar logo do computador"}</span>
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            onChange={handleArquivoLogo}
            disabled={processandoImagem}
          />
        </label>

        {formData.logoUrl && (
          <div className="preview-imagem-box">
            <img src={formData.logoUrl} alt="Prévia do logo" className="preview-imagem" />
            <button
              type="button"
              className="btn-remover-imagem"
              onClick={() => setFormData((prev) => ({ ...prev, logoUrl: "" }))}
            >
              Remover logo
            </button>
          </div>
        )}
      </div>

      <div className="campos-coordenadas">
        <Input
          label="Latitude (opcional)"
          name="lat"
          type="number"
          step="any"
          value={formData.lat}
          onChange={handleChange}
          placeholder="-22.8833"
        />
        <Input
          label="Longitude (opcional)"
          name="lng"
          type="number"
          step="any"
          value={formData.lng}
          onChange={handleChange}
          placeholder="-43.1036"
        />
      </div>

      <button type="submit" disabled={enviando || processandoImagem}>
        {enviando ? "Cadastrando..." : "Cadastrar Mercado"}
      </button>
    </form>
  );
};

export default FormularioMercado;
