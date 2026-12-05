import path from "node:path";
import express from "express";
import type { NextFunction, Request, Response } from "express";
import { analisar } from "./src/analise.ts";
import { esquecer, responder } from "./src/suspeito.ts";
import {
  apagarEstado,
  aplicarTurno,
  casoPublico,
  desfechoFinal,
  pegarEstado,
  pistasDitasNaFala,
  planejarTurno,
  resumoEstado,
  salvarRegistro,
} from "./src/jogo.ts";
import type { RespostaPergunta } from "./src/tipos.ts";

const PORTA = Number(process.env.PORTA ?? 3000);
const LIMITE_TEXTO = 500;

if (!process.env.OPENROUTER_API_KEY && !process.env.LLM_URL?.includes("localhost")) {
  console.warn("Aviso: OPENROUTER_API_KEY não definida. Copie .env.example para .env.");
}

const app = express();
app.use(express.json({ limit: "10kb" }));
app.use(express.static(path.join(import.meta.dirname, "public")));

app.get("/api/caso", (_req: Request, res: Response) => {
  res.json(casoPublico());
});

app.post("/api/pergunta", async (req: Request, res: Response) => {
  const { sessao, texto } = req.body ?? {};

  if (typeof sessao !== "string" || !sessao || typeof texto !== "string" || !texto.trim()) {
    res.status(400).json({ erro: "Envie sessao e texto." });
    return;
  }
  if (texto.length > LIMITE_TEXTO) {
    res.status(400).json({ erro: `Pergunta acima de ${LIMITE_TEXTO} caracteres.` });
    return;
  }

  const estado = pegarEstado(sessao);
  if (estado.fim) {
    res.status(409).json({ erro: "O interrogatório terminou. Comece um novo." });
    return;
  }

  try {
    const { analise, uso: usoAnalise } = await analisar(texto);
    const plano = planejarTurno(estado, analise);
    const { texto: fala, uso: usoSuspeito } = await responder(sessao, texto, plano);
    plano.revelar.push(...pistasDitasNaFala(estado, plano, fala));

    const usoTurno = {
      entrada: usoAnalise.entrada + usoSuspeito.entrada,
      saida: usoAnalise.saida + usoSuspeito.saida,
    };
    aplicarTurno(estado, plano, usoTurno);

    console.log(
      `[pergunta ${estado.perguntas}] tópicos: ${analise.topicos.join(", ") || "-"} | pressão ${analise.pressao} | estresse ${estado.estresse}${estado.fim ? ` | fim: ${estado.fim}` : ""}`
    );

    if (estado.fim) {
      salvarRegistro(estado).catch((erro) => console.error("Não consegui salvar o registro:", erro));
    }

    const corpo: RespostaPergunta = {
      analise,
      resposta: fala,
      novasPistas: plano.revelar.map((pista) => ({
        id: pista.id,
        titulo: pista.titulo,
        texto: pista.texto,
      })),
      estado: resumoEstado(estado),
      tokens: { turno: usoTurno, total: estado.tokens },
      desfecho: desfechoFinal(estado),
    };
    res.json(corpo);
  } catch (erro) {
    console.error(erro instanceof Error ? erro.message : erro);
    res.status(502).json({ erro: "Não consegui falar com a LLM agora. Tente de novo." });
  }
});

app.post("/api/reiniciar", (req: Request, res: Response) => {
  const { sessao } = req.body ?? {};
  if (typeof sessao === "string" && sessao) {
    apagarEstado(sessao);
    esquecer(sessao);
  }
  res.json({ ok: true });
});

app.use((erro: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error(erro instanceof Error ? erro.message : erro);
  res.status(400).json({ erro: "Requisição inválida." });
});

app.listen(PORTA, () => {
  console.log(`Interrogatório rodando em http://localhost:${PORTA}`);
});
