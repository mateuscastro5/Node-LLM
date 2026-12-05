import type { CasoPublico, DesfechoFinal, Evidencia, EstadoPublico, RespostaPergunta } from "../src/tipos.ts";

let sessao = crypto.randomUUID();
let caso: CasoPublico;
const pistasDescobertas = new Map<string, string>();

const conversa = buscar<HTMLDivElement>("#conversa");
const formulario = buscar<HTMLFormElement>("#formulario");
const campoPergunta = buscar<HTMLTextAreaElement>("#pergunta");
const botaoEnviar = buscar<HTMLButtonElement>("#enviar");
const barraNivel = buscar<HTMLDivElement>("#barra-nivel");
const estresseTexto = buscar<HTMLDivElement>("#estresse-texto");
const status = buscar<HTMLDivElement>("#status");
const listaPistas = buscar<HTMLUListElement>("#pistas");
const arquivo = buscar<HTMLDivElement>("#arquivo");
const telaFim = buscar<HTMLDivElement>("#fim");

function buscar<Tipo extends HTMLElement>(seletor: string): Tipo {
  const elemento = document.querySelector<Tipo>(seletor);
  if (!elemento) throw new Error(`Elemento ${seletor} não encontrado`);
  return elemento;
}

function criar(tag: string, classe = "", texto = ""): HTMLElement {
  const elemento = document.createElement(tag);
  if (classe) elemento.className = classe;
  if (texto) elemento.textContent = texto;
  return elemento;
}

//Chat

function adicionarMensagem(classe: string, texto: string): HTMLElement {
  const mensagem = criar("div", `msg ${classe}`, texto);
  conversa.appendChild(mensagem);
  mensagem.scrollIntoView({ behavior: "smooth" });
  return mensagem;
}

function escreverFala(destino: HTMLElement, fala: string) {
  for (const trecho of fala.split(/(\*[^*]+\*)/)) {
    if (!trecho) continue;
    if (trecho.startsWith("*") && trecho.endsWith("*")) {
      destino.appendChild(criar("em", "", trecho.slice(1, -1)));
    } else {
      destino.appendChild(document.createTextNode(trecho));
    }
  }
}

function mostrarResposta(mensagem: HTMLElement, dados: RespostaPergunta) {
  mensagem.textContent = "";

  const { topicos, pressao, confronto, resumo } = dados.analise;
  const analise = criar("div", "analise", `tópicos: ${topicos.join(", ") || "-"} · pressão ${pressao} · ${resumo}`);
  if (confronto) analise.appendChild(criar("span", "confronto", " · CONFRONTO"));
  mensagem.appendChild(analise);

  const fala = criar("div");
  escreverFala(fala, dados.resposta);
  mensagem.appendChild(fala);

  for (const pista of dados.novasPistas) {
    pistasDescobertas.set(pista.id, pista.texto);
    mensagem.appendChild(criar("div", "pista-nova", `Nova pista: ${pista.titulo}`));
  }
}

//Painel

function atualizarPainel(estado: EstadoPublico, tokens = { entrada: 0, saida: 0 }) {
  const matiz = 120 - estado.estresse * 1.2;
  barraNivel.style.width = `${estado.estresse}%`;
  barraNivel.style.background = `hsl(${matiz}, 65%, 45%)`;
  estresseTexto.textContent = `${estado.estresse}/100 · ${estado.faixa}`;
  status.textContent = `Perguntas restantes: ${estado.perguntasRestantes} · Tokens: ${tokens.entrada} entrada / ${tokens.saida} saída`;
  desenharPistas();
}

function desenharPistas() {
  listaPistas.textContent = "";
  for (const pista of caso.pistas) {
    const texto = pistasDescobertas.get(pista.id);
    const item = texto ? criar("li", "", `✔ ${pista.titulo}: ${texto}`) : criar("li", "bloqueada", "🔒 ???");
    listaPistas.appendChild(item);
  }
}

function desenharEvidencia(evidencia: Evidencia) {
  arquivo.appendChild(criar("h3", "", `${evidencia.id} · ${evidencia.titulo}`));
  if (evidencia.conteudo) arquivo.appendChild(criar("p", "", evidencia.conteudo));
  if (evidencia.registros) {
    const tabela = criar("table");
    for (const registro of evidencia.registros) {
      const linha = criar("tr");
      for (const valor of [registro.hora, registro.tipo, registro.pessoa, registro.catraca]) {
        linha.appendChild(criar("td", "", valor));
      }
      tabela.appendChild(linha);
    }
    arquivo.appendChild(tabela);
  }
}

//Fim

const TITULOS = {
  confessou: "Caso resolvido!",
  advogado: "Rafael pediu um advogado",
  sem_perguntas: "Suas perguntas acabaram",
};

function mostrarFim(desfecho: DesfechoFinal, estado: EstadoPublico) {
  buscar("#fim-titulo").textContent = TITULOS[desfecho.resultado];
  buscar("#fim-contradicao").textContent = `A contradição: ${desfecho.contradicao}`;
  buscar("#fim-verdade").textContent = `O que aconteceu: ${desfecho.verdade}`;
  const usadas = caso.limitePerguntas - estado.perguntasRestantes;
  buscar("#fim-resumo").textContent = `Perguntas usadas: ${usadas} · Pistas: ${estado.pistas.length}/${caso.pistas.length}`;
  telaFim.hidden = false;
  botaoEnviar.disabled = true;
}

//Ações

async function enviarPergunta(evento: SubmitEvent) {
  evento.preventDefault();
  const texto = campoPergunta.value.trim();
  if (!texto) return;

  adicionarMensagem("detetive", texto);
  campoPergunta.value = "";
  botaoEnviar.disabled = true;
  const aguarde = adicionarMensagem("suspeito", "Rafael está pensando...");

  try {
    const resposta = await fetch("/api/pergunta", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessao, texto }),
    });
    const dados = await resposta.json();
    if (!resposta.ok) {
      aguarde.textContent = dados.erro;
      botaoEnviar.disabled = false;
      return;
    }

    const resultado = dados as RespostaPergunta;
    mostrarResposta(aguarde, resultado);
    atualizarPainel(resultado.estado, resultado.tokens.total);

    if (resultado.desfecho) mostrarFim(resultado.desfecho, resultado.estado);
    else botaoEnviar.disabled = false;
  } catch {
    aguarde.textContent = "Servidor fora do ar?";
    botaoEnviar.disabled = false;
  }
  campoPergunta.focus();
}

async function reiniciar() {
  await fetch("/api/reiniciar", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sessao }),
  });
  sessao = crypto.randomUUID();
  pistasDescobertas.clear();
  conversa.textContent = "";
  telaFim.hidden = true;
  botaoEnviar.disabled = false;
  comecar();
}

function comecar() {
  adicionarMensagem("sistema", `${caso.titulo}\n\n${caso.resumoPublico}\n\nSuspeito: ${caso.suspeito.nome}, ${caso.suspeito.idade} anos. ${caso.suspeito.descricao}\nVocê tem ${caso.limitePerguntas} perguntas.`);
  atualizarPainel(caso.estadoInicial);
  campoPergunta.focus();
}

async function iniciar() {
  const resposta = await fetch("/api/caso");
  caso = await resposta.json();
  for (const evidencia of caso.evidencias) desenharEvidencia(evidencia);
  comecar();
}

formulario.addEventListener("submit", enviarPergunta);
campoPergunta.addEventListener("keydown", (evento) => {
  if (evento.key === "Enter" && !evento.shiftKey) {
    evento.preventDefault();
    formulario.requestSubmit();
  }
});
buscar<HTMLButtonElement>("#reiniciar").addEventListener("click", reiniciar);

iniciar();
