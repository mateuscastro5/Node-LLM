//LLM

export interface Mensagem {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface Uso {
  entrada: number;
  saida: number;
}

export interface RespostaLLM {
  texto: string;
  uso: Uso;
}

//Análise

export type Topico =
  | "onde_estava"
  | "transporte"
  | "chave_armario"
  | "mochila"
  | "drone"
  | "trabalho_dinheiro"
  | "outro";

export type Pressao = 0 | 1 | 2 | 3;

export interface Analise {
  topicos: Topico[];
  pressao: Pressao;
  confronto: boolean;
  resumo: string;
}

//Caso(dados/caso.json)

export interface RegistroCatraca {
  hora: string;
  tipo: string;
  pessoa: string;
  catraca: string;
}

export interface Evidencia {
  id: string;
  titulo: string;
  conteudo?: string;
  registros?: RegistroCatraca[];
}

export interface Pista {
  id: string;
  topico: Topico;
  estresseMinimo: number;
  titulo: string;
  texto: string;
  fato: string;
  assunto: string;
  sinais?: string[];
}

export interface Caso {
  titulo: string;
  resumoPublico: string;
  suspeito: { nome: string; idade: number; descricao: string };
  limitePerguntas: number;
  estresseInicial: number;
  evidencias: Evidencia[];
  pistas: Pista[];
  contradicao: {
    requer: string[];
    estresseParaConfessar: number;
    descricao: string;
    negacao: string;
  };
  confissao: string;
  advogado: string;
}

//Jogo

export type Fim = "confessou" | "advogado" | "sem_perguntas";
export type Desfecho = "nega" | "confessa" | "advogado";

export interface Estado {
  estresse: number;
  pistas: string[];
  perguntas: number;
  confrontos: number;
  fim: Fim | null;
  tokens: Uso;
}

export interface Plano {
  revelar: Pista[];
  desconversar: Pista[];
  confrontoValido: boolean;
  desfecho: Desfecho | null;
  estresse: number;
  fim: Fim | null;
}

//API

export interface EstadoPublico {
  estresse: number;
  faixa: string;
  pistas: string[];
  perguntasRestantes: number;
  fim: Fim | null;
}

export interface CasoPublico {
  titulo: string;
  resumoPublico: string;
  suspeito: Caso["suspeito"];
  evidencias: Evidencia[];
  limitePerguntas: number;
  pistas: { id: string; titulo: string }[];
  estadoInicial: EstadoPublico;
}

export interface DesfechoFinal {
  resultado: Fim;
  contradicao: string;
  verdade: string;
}

export interface RespostaPergunta {
  analise: Analise;
  resposta: string;
  novasPistas: { id: string; titulo: string; texto: string }[];
  estado: EstadoPublico;
  tokens: { turno: Uso; total: Uso };
  desfecho?: DesfechoFinal;
}
