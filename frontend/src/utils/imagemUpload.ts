const TAMANHO_MAX_ARQUIVO_BYTES = 5 * 1024 * 1024; // 5 MB

export async function converterImagemParaDataUrl(
  arquivo: File,
  dimensaoMaxima = 600,
  qualidade = 0.78
): Promise<string> {
  if (!arquivo.type.startsWith("image/")) {
    throw new Error("Selecione um arquivo de imagem válido (PNG, JPG ou WebP).");
  }

  if (arquivo.size > TAMANHO_MAX_ARQUIVO_BYTES) {
    throw new Error("A imagem original deve ter no máximo 5 MB.");
  }

  const dataUrlOriginal = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Não foi possível ler o arquivo de imagem."));
    reader.readAsDataURL(arquivo);
  });

  return new Promise<string>((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const proporcao = Math.min(1, dimensaoMaxima / Math.max(img.width, img.height));
      const largura = Math.max(1, Math.round(img.width * proporcao));
      const altura = Math.max(1, Math.round(img.height * proporcao));

      const canvas = document.createElement("canvas");
      canvas.width = largura;
      canvas.height = altura;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(dataUrlOriginal);
        return;
      }

      ctx.drawImage(img, 0, 0, largura, altura);
      const comprimida = canvas.toDataURL("image/jpeg", qualidade);
      resolve(comprimida);
    };
    img.onerror = () => reject(new Error("Falha ao processar a imagem selecionada."));
    img.src = dataUrlOriginal;
  });
}
