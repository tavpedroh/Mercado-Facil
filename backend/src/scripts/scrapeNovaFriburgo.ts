import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";
import mongoose from "mongoose";
import {
  coletarOfertasPorCidade,
  importarEncarteImagem,
} from "../scrapers/coletorCidadesService";
import { ingerirOfertasNoBanco } from "../scrapers/ingestaoService";
import {
  obterFontesPorCidade,
  type CidadeSlug,
} from "../scrapers/mercadosPorCidade";
import { extrairOfertasDeTextoEncarte } from "../scrapers/parsers/jsonLdParser";
import {
  extrairOfertasComIaLocal,
  type OpcoesExtratorAi,
} from "../scrapers/parsers/extratorLocalAi";

// Carrega backend/.env mesmo quando executado a partir da raiz do monorepo
const backendEnvPath = path.resolve(__dirname, "../../.env");
if (fs.existsSync(backendEnvPath)) {
  dotenv.config({ path: backendEnvPath });
} else {
  dotenv.config();
}

function descobrirLlamaServerLocal(urlCli?: string): OpcoesExtratorAi | undefined {
  const urlExplicita = urlCli || process.env.LLAMA_SERVER_URL;
  if (urlExplicita) {
    return {
      baseUrl: urlExplicita.replace(/\/$/, ""),
      apiKey: process.env.LLAMA_API_KEY,
    };
  }

  if (process.platform !== "win32") {
    return undefined;
  }

  try {
    const psScript = `
      $llama = Get-CimInstance Win32_Process -Filter "Name = 'llama-server.exe'" | Select-Object -First 1
      if ($llama) { $llama.CommandLine }
    `;
    const cmd = execFileSync(
      "powershell.exe",
      ["-NoProfile", "-NonInteractive", "-Command", psScript],
      { encoding: "utf8" }
    ).trim();

    if (!cmd) return undefined;

    const host = cmd.match(/--host\s+(\S+)/)?.[1] ?? "127.0.0.1";
    const port = cmd.match(/--port\s+(\d+)/)?.[1] ?? "8080";
    const apiKey = cmd.match(/--api-key\s+(\S+)/)?.[1];
    return {
      baseUrl: `http://${host}:${port}`,
      apiKey,
    };
  } catch {
    return undefined;
  }
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const cidadeIdx = args.indexOf("--cidade");
  const cidade = (cidadeIdx !== -1 ? args[cidadeIdx + 1] : "niteroi") as CidadeSlug;
  const mercadoIdx = args.indexOf("--mercado");
  const mercadoId = mercadoIdx !== -1 ? args[mercadoIdx + 1] : undefined;
  const encarteIdx = args.indexOf("--encarte");
  const arquivoEncarte = encarteIdx !== -1 ? args[encarteIdx + 1] : undefined;
  const imagemIdx = args.indexOf("--imagem");
  const arquivoImagem = imagemIdx !== -1 ? args[imagemIdx + 1] : undefined;
  const llamaUrlIdx = args.indexOf("--llama-url");
  const llamaUrlCli = llamaUrlIdx !== -1 ? args[llamaUrlIdx + 1] : undefined;
  const limiteIdx = args.indexOf("--limite");
  const limitePorMercado = limiteIdx !== -1 ? Number(args[limiteIdx + 1]) || 20 : 20;

  if (!dryRun) {
    const uri = process.env.MONGODB_URI;
    if (!uri) {
      console.error(
        `Erro: defina MONGODB_URI em ${backendEnvPath} ou execute com --dry-run.`
      );
      process.exit(1);
    }
    await mongoose.connect(uri);
  }

  try {
    if (arquivoImagem) {
      const iaLocal = descobrirLlamaServerLocal(llamaUrlCli);
      if (!iaLocal) {
        throw new Error(
          "Nenhum llama-server ativo encontrado via Bionic. Carregue um modelo no Bionic ou passe --llama-url http://127.0.0.1:PORTA."
        );
      }

      const fontes = obterFontesPorCidade(undefined, mercadoId ? [mercadoId] : undefined);
      const fonte = fontes[0];
      if (!fonte) {
        throw new Error(`Mercado '${mercadoId ?? ""}' não encontrado.`);
      }

      const relatorio = await importarEncarteImagem(arquivoImagem, fonte, {
        iaLocal,
        dryRun,
      });
      console.log(JSON.stringify(relatorio, null, 2));
      return;
    }

    if (arquivoEncarte) {
      const fontes = obterFontesPorCidade(undefined, mercadoId ? [mercadoId] : undefined);
      const fonte = fontes[0];
      if (!fonte) {
        throw new Error(`Mercado '${mercadoId ?? ""}' não encontrado.`);
      }

      const texto = fs.readFileSync(path.resolve(arquivoEncarte), "utf8");
      let ofertas = extrairOfertasDeTextoEncarte(texto, fonte.nome);

      if (ofertas.length === 0) {
        const iaLocal = descobrirLlamaServerLocal(llamaUrlCli);
        if (iaLocal) {
          ofertas = await extrairOfertasComIaLocal(texto, fonte.nome, iaLocal);
        }
      }

      const relatorio = await ingerirOfertasNoBanco(
        { ...fonte, estrategia: "texto-encarte" },
        ofertas,
        { dryRun }
      );
      console.log(JSON.stringify(relatorio, null, 2));
      return;
    }

    const relatorios = await coletarOfertasPorCidade({
      cidade,
      mercadosIds: mercadoId ? [mercadoId] : undefined,
      limitePorMercado,
      dryRun,
    });

    console.log(JSON.stringify(relatorios, null, 2));
  } finally {
    if (!dryRun && mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  }
}

main().catch((err) => {
  console.error("Erro ao executar coleta:", err);
  process.exit(1);
});
