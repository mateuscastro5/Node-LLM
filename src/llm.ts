import type { Mensagem, RespostaLLM } from "./tipos.ts";

const URL = process.env.LLM_URL ?? "https://openrouter.ai/api/v1/chat/completions";
const MODELO = process.env.LLM_MODELO ?? "openrouter/free";
const CHAVE = process.env.OPENROUTER_API_KEY ?? "";

interface Opcoes {
  temperatura?: number;
  maxTokens?: number;
}

export async function chamarLLM(
  mensagens: Mensagem[],
  { temperatura = 0.7, maxTokens = 400 }: Opcoes = {}
): Promise<RespostaLLM> {
  const resposta = await fetch(URL, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${CHAVE}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: MODELO,
      messages: mensagens,
      temperature: temperatura,
      max_tokens: maxTokens,
      reasoning: { enabled: false },
    }),
  });

  if (!resposta.ok) {
    throw new Error(`LLM respondeu ${resposta.status}: ${await resposta.text()}`);
  }

  const dados = await resposta.json();

  const uso = {
    entrada: dados.usage?.prompt_tokens ?? 0,
    saida: dados.usage?.completion_tokens ?? 0,
  };
  console.log(`[tokens] entrada ${uso.entrada} | saída ${uso.saida} | modelo ${dados.model ?? MODELO}`);

  const texto: string = dados.choices?.[0]?.message?.content ?? "";
  if (!texto.trim()) {
    throw new Error(`LLM respondeu sem texto (finish_reason: ${dados.choices?.[0]?.finish_reason ?? "?"})`);
  }
  return { texto, uso };
}
