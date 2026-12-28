import Anthropic from '@anthropic-ai/sdk';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { findAiModel, type AiRole, type TokenUsage } from '../../utils/aiModels.js';

// Uma porta só para os dois fornecedores de IA (Anthropic e Google), para o admin poder trocar o
// modelo de cada papel sem mexer no resto. Cada chamada devolve o texto, o consumo de tokens
// (para a estimativa de custo) e o tempo de resposta.

export interface LlmMessage {
  role: 'user' | 'assistant';
  text: string;
}

export interface LlmResult {
  text: string;
  usage: TokenUsage;
  ms: number;
}

export class LlmConfigError extends Error {}

// checkpoint = preceptor acompanhando em tempo real: mesmo modelo do preceptor, resposta curta.
// classify = sugestão de área/subárea das questões, em lotes (só admin).
// draft = rascunho de questões do banco VIP (só admin): texto longo, com raciocínio clínico.
export type LlmRole = AiRole | 'checkpoint' | 'classify' | 'draft';

interface Options {
  modelId: string;
  role: LlmRole;
  system: string;
  messages: LlmMessage[];
}

// Falas: respostas curtas e rápidas. Preceptor: espaço para raciocinar e escrever o feedback.
const MAX_TOKENS: Record<LlmRole, number> = { patient: 2000, checkpoint: 4000, preceptor: 8000, feedback: 8000, classify: 8000, draft: 16000 };
const EFFORT: Record<LlmRole, 'low' | 'medium'> = { patient: 'low', checkpoint: 'low', preceptor: 'medium', feedback: 'medium', classify: 'low', draft: 'medium' };

let anthropicClient: Anthropic | null = null;

async function callAnthropic({ modelId, role, system, messages }: Options): Promise<Omit<LlmResult, 'ms'>> {
  if (!process.env.ANTHROPIC_API_KEY) throw new LlmConfigError('Chave da Anthropic (ANTHROPIC_API_KEY) não configurada na Vercel.');
  anthropicClient ??= new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

  const response = await anthropicClient.messages.create({
    model: modelId,
    max_tokens: MAX_TOKENS[role],
    // Dois pontos de cache: a parte fixa (instruções + ficha + roteiro), que o preceptor relê a
    // cada fala com uma transcrição nova depois dela, e a conversa inteira, que o paciente estende.
    system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],
    messages: messages.map((m) => ({ role: m.role, content: m.text })),
    cache_control: { type: 'ephemeral' },
    output_config: { effort: EFFORT[role] },
  });

  const text = response.content
    .map((block) => (block.type === 'text' ? block.text : ''))
    .join('')
    .trim();
  const u = response.usage;
  return {
    text: response.stop_reason === 'refusal' && !text ? '(a IA recusou responder a este trecho)' : text,
    usage: {
      input: u.input_tokens + (u.cache_creation_input_tokens ?? 0),
      cacheRead: u.cache_read_input_tokens ?? 0,
      output: u.output_tokens,
    },
  };
}

// thoughtsTokenCount existe na API (raciocínio, cobrado como saída), mas não no tipo da SDK.
const numberField = (obj: unknown, key: string): number => {
  const value = typeof obj === 'object' && obj !== null ? (obj as Record<string, unknown>)[key] : undefined;
  return typeof value === 'number' ? value : 0;
};

async function callGemini({ modelId, role, system, messages }: Options): Promise<Omit<LlmResult, 'ms'>> {
  if (!process.env.GEMINI_API_KEY) throw new LlmConfigError('Chave do Gemini (GEMINI_API_KEY) não configurada na Vercel.');
  const model = new GoogleGenerativeAI(process.env.GEMINI_API_KEY).getGenerativeModel({
    model: modelId,
    systemInstruction: system,
    generationConfig: { maxOutputTokens: MAX_TOKENS[role] },
  });

  const result = await model.generateContent({
    contents: messages.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.text }] })),
  });
  const meta = result.response.usageMetadata;
  const cached = meta?.cachedContentTokenCount ?? 0;
  return {
    text: result.response.text().trim(),
    usage: {
      input: (meta?.promptTokenCount ?? 0) - cached,
      cacheRead: cached,
      output: (meta?.candidatesTokenCount ?? 0) + numberField(meta, 'thoughtsTokenCount'),
    },
  };
}

export async function generate(options: Options): Promise<LlmResult> {
  const model = findAiModel(options.modelId);
  if (!model) throw new LlmConfigError(`Modelo desconhecido: ${options.modelId}`);
  const started = Date.now();
  const result = model.provider === 'anthropic' ? await callAnthropic(options) : await callGemini(options);
  return { ...result, ms: Date.now() - started };
}
