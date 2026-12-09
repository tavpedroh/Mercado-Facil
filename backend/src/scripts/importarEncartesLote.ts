import path from "node:path";
import dotenv from "dotenv";
import mongoose from "mongoose";
import { listarImagensEncarte, montarPlanoLoteEncartes } from "../scrapers/loteEncartes";
import { extrairOfertasDeImagemComIaLocal } from "../scrapers/parsers/extratorImagemAi";
import { ingerirOfertasNoBanco } from "../scrapers/ingestaoService";
import { obterFontesPorCidade } from "../scrapers/mercadosPorCidade";

dotenv.config({ path: path.resolve(__dirname, "../../.env") });

function parseArgs(argv: string[]) {
  const opts = {
    dir: path.resolve(__dirname, "../../../encartes"),
    mercado: null as string | null,
    dryRun: false,
  };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--dir") opts.dir = path.resolve(argv[++i] || opts.dir);
    else if (argv[i] === "--mercado") opts.mercado = argv[++i] || null;
    else if (argv[i] === "--dry-run") opts.dryRun = true;
  }
  return opts;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const imagens = listarImagensEncarte(opts.dir, opts.mercado);
  const plano = montarPlanoLoteEncartes(imagens, opts.mercado || "Mercado Local");

  console.log(`\n=== Importador de Encartes em Lote (${opts.dryRun ? "DRY-RUN" : "PRODUÇÃO"}) ===`);
  console.log(`Pasta: ${opts.dir} | Imagens encontradas: ${plano.totalArquivos}`);

  if (plano.totalArquivos === 0) {
    console.log("Nenhuma imagem (.jpg, .jpeg, .png, .webp) encontrada.");
    return;
  }

  const baseUrl = process.env.LLAMA_SERVER_URL || "http://127.0.0.1:8080";
  const apiKey = process.env.LLAMA_API_KEY;
  const model = process.env.LLAMA_VISION_MODEL || "Qwen3.5-9B-Q4_K_M";

  if (!opts.dryRun) {
    const uri = process.env.MONGODB_URI;
    if (!uri) {
      throw new Error("MONGODB_URI não definida em backend/.env (use --dry-run para simular).");
    }
    await mongoose.connect(uri);
  }

  const fontesConhecidas = obterFontesPorCidade();

  try {
    for (const [mercado, arquivos] of Object.entries(plano.porMercado)) {
      console.log(`\n-> Mercado: ${mercado} (${arquivos.length} imagem(ns))`);
      const fonteMatch = fontesConhecidas.find(
        (f) => f.nome.toLowerCase() === mercado.toLowerCase()
      );
      const fonteBase = {
        id: fonteMatch?.id ?? mercado.toLowerCase().replace(/\s+/g, "-"),
        nome: fonteMatch?.nome ?? mercado,
        cidade: fonteMatch?.cidade ?? "Niterói - RJ",
        endereco: fonteMatch?.endereco ?? "",
        horarioFuncionamento: fonteMatch?.horarioFuncionamento ?? "",
        coordenadas: fonteMatch?.coordenadas ?? { lat: -22.8833, lng: -43.1036 },
        siteUrl: fonteMatch?.siteUrl ?? "",
        ofertasUrl: fonteMatch?.ofertasUrl ?? "",
        estrategia: "texto-encarte" as const,
        ativo: true,
      };

      for (const arq of arquivos) {
        try {
          console.log(`   Extraindo: ${arq.nomeArquivo}...`);
          const ofertas = await extrairOfertasDeImagemComIaLocal(arq.caminhoCompleto, mercado, {
            baseUrl,
            apiKey,
            model,
          });
          const relatorio = await ingerirOfertasNoBanco(fonteBase, ofertas, { dryRun: opts.dryRun });
          console.log(
            `   OK: coletadas=${relatorio.coletadas} | válidas=${relatorio.validas} | criadas=${relatorio.criadas} | atualizadas=${relatorio.atualizadas}`
          );
        } catch (err) {
          console.error(
            `   ERRO em ${arq.nomeArquivo}:`,
            err instanceof Error ? err.message : String(err)
          );
        }
      }
    }
  } finally {
    if (!opts.dryRun && mongoose.connection.readyState === 1) {
      await mongoose.disconnect();
    }
  }
}

main().catch((err) => {
  console.error("Falha no importador de encartes:", err);
  process.exit(1);
});
