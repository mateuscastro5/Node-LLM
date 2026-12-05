import { readFile, writeFile } from "node:fs/promises";
import type {
  Analise,
  Caso,
  CasoPublico,
  DesfechoFinal,
  Estado,
  EstadoPublico,
  Fim,
  Pista,
  Plano,
  Pressao,
  Uso,
} from "./tipos.ts";

export const caso: Caso = JSON.parse(
  await readFile(new URL("../dados/caso.json", import.meta.url), "utf8")
);

const ARQUIVO_REGISTROS = new URL("../interrogatorios.json", import.meta.url);

//Estresse

const VARIACAO: Record<Pressao, number> = { 0: -5, 1: 6, 2: 12, 3: 12 };
const VARIACAO_CONFRONTO = 25;

const FAIXAS = [
  { ate: 29, nome: "calmo", comportamento: "simpático, faz piada, responde com tranquilidade" },
  { ate: 59, nome: "inquieto", comportamento: "respostas mais curtas, desvia do assunto, repete 'olha'" },
  { ate: 84, nome: "nervoso", comportamento: "gagueja, fala rápido, pede para acabar logo (mas não muda os fatos)" },
  { ate: 100, nome: "à beira de quebrar", comportamento: "defensivo, irritado, ameaça chamar um advogado" },
];

export function faixa(estresse: number) {
  return FAIXAS.find((item) => estresse <= item.ate) ?? FAIXAS[FAIXAS.length - 1];
}

function limitar(valor: number) {
  return Math.min(100, Math.max(0, valor));
}

//Partidas

const partidas = new Map<string, Estado>();

export function novoEstado(): Estado {
  return {
    estresse: caso.estresseInicial,
    pistas: [],
    perguntas: 0,
    confrontos: 0,
    fim: null,
    tokens: { entrada: 0, saida: 0 },
  };
}

export function pegarEstado(sessao: string): Estado {
  let estado = partidas.get(sessao);
  if (!estado) {
    estado = novoEstado();
    partidas.set(sessao, estado);
  }
  return estado;
}

export function apagarEstado(sessao: string) {
  partidas.delete(sessao);
}

//Turno

export function planejarTurno(estado: Estado, analise: Analise): Plano {
  const revelar: Pista[] = [];
  const desconversar: Pista[] = [];

  const topicos = analise.confronto ? [] : analise.topicos;

  for (const topico of topicos) {
    const pistasDoTopico = caso.pistas.filter(
      (pista) => pista.topico === topico && !estado.pistas.includes(pista.id)
    );
    for (const pista of pistasDoTopico) {
      if (estado.estresse >= pista.estresseMinimo) revelar.push(pista);
      else desconversar.push(pista);
    }
  }

  const temRequisitos = caso.contradicao.requer.every((id) => estado.pistas.includes(id));
  const confrontoValido = analise.confronto && temRequisitos;

  let variacao = VARIACAO[analise.pressao];
  if (confrontoValido) variacao = VARIACAO_CONFRONTO;
  else if (analise.confronto) variacao = VARIACAO[2];

  const estresse = limitar(estado.estresse + variacao);

  let desfecho: Plano["desfecho"] = null;
  if (confrontoValido) {
    desfecho = estresse >= caso.contradicao.estresseParaConfessar ? "confessa" : "nega";
  }
  if (desfecho !== "confessa" && estresse >= 100) desfecho = "advogado";

  let fim: Fim | null = null;
  if (desfecho === "confessa") fim = "confessou";
  else if (desfecho === "advogado") fim = "advogado";
  else if (estado.perguntas + 1 >= caso.limitePerguntas) fim = "sem_perguntas";

  if (desfecho === "advogado") {
    return { revelar: [], desconversar: [], confrontoValido, desfecho, estresse, fim };
  }

  return { revelar, desconversar, confrontoValido, desfecho, estresse, fim };
}

export function pistasDitasNaFala(estado: Estado, plano: Plano, fala: string): Pista[] {
  const texto = fala.toLowerCase();
  return caso.pistas.filter(
    (pista) =>
      !estado.pistas.includes(pista.id) &&
      !plano.revelar.includes(pista) &&
      (pista.sinais ?? []).some((sinal) => texto.includes(sinal.toLowerCase()))
  );
}

export function aplicarTurno(estado: Estado, plano: Plano, uso: Uso = { entrada: 0, saida: 0 }) {
  estado.estresse = plano.estresse;
  for (const pista of plano.revelar) estado.pistas.push(pista.id);
  estado.perguntas += 1;
  if (plano.confrontoValido) estado.confrontos += 1;
  estado.fim = plano.fim;
  estado.tokens.entrada += uso.entrada;
  estado.tokens.saida += uso.saida;
  return estado;
}


export function resumoEstado(estado: Estado): EstadoPublico {
  return {
    estresse: estado.estresse,
    faixa: faixa(estado.estresse).nome,
    pistas: estado.pistas,
    perguntasRestantes: caso.limitePerguntas - estado.perguntas,
    fim: estado.fim,
  };
}

export function casoPublico(): CasoPublico {
  return {
    titulo: caso.titulo,
    resumoPublico: caso.resumoPublico,
    suspeito: caso.suspeito,
    evidencias: caso.evidencias,
    limitePerguntas: caso.limitePerguntas,
    pistas: caso.pistas.map((pista) => ({ id: pista.id, titulo: pista.titulo })),
    estadoInicial: resumoEstado(novoEstado()),
  };
}

export function desfechoFinal(estado: Estado): DesfechoFinal | undefined {
  if (!estado.fim) return undefined;
  return {
    resultado: estado.fim,
    contradicao: caso.contradicao.descricao,
    verdade: caso.confissao,
  };
}

export async function salvarRegistro(estado: Estado) {
  let registros: unknown[] = [];
  try {
    registros = JSON.parse(await readFile(ARQUIVO_REGISTROS, "utf8"));
  } catch {
    registros = [];
  }
  registros.push({
    data: new Date().toISOString(),
    resultado: estado.fim,
    perguntas: estado.perguntas,
    estresseFinal: estado.estresse,
    pistas: estado.pistas,
    tokens: estado.tokens,
  });
  await writeFile(ARQUIVO_REGISTROS, JSON.stringify(registros, null, 2));
}
