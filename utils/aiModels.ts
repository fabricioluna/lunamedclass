// Modelos de IA dos simulados com pacientes virtuais: o admin escolhe um modelo para as FALAS
// (paciente, família, enfermagem: muitas chamadas curtas, precisam ser rápidas e baratas) e outro
// para o PRECEPTOR (avisos e feedback: poucas chamadas, exigem raciocínio clínico). A escolha fica
// em config/aiModels; este arquivo é a lista fechada do que pode ser escolhido, usada pela tela
// do admin e pelo servidor (que nunca aceita um id fora daqui).

export type AiProvider = 'anthropic' | 'gemini';
export type AiRole = 'patient' | 'preceptor' | 'feedback';

export interface AiModelInfo {
  id: string;
  label: string;
  provider: AiProvider;
  // US$ por milhão de tokens. Gemini Flash já com o preço anunciado para 2027-01-01 (o dobro).
  priceIn: number;
  priceOut: number;
  priceCacheRead: number;
}

export const AI_MODELS: readonly AiModelInfo[] = [
  { id: 'claude-haiku-5-5', label: 'Claude Haiku 5.5', provider: 'anthropic', priceIn: 0.1, priceOut: 0.5, priceCacheRead: 0.01 },
  { id: 'claude-sonnet-5-5', label: 'Claude Sonnet 5.5', provider: 'anthropic', priceIn: 2, priceOut: 10, priceCacheRead: 0.1 },
  { id: 'claude-opus-5-5', label: 'Claude Opus 5.5', provider: 'anthropic', priceIn: 4, priceOut: 20, priceCacheRead: 0.2 },
  { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite', provider: 'gemini', priceIn: 0.3, priceOut: 2.5, priceCacheRead: 0.03 },
  { id: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash', provider: 'gemini', priceIn: 1.5, priceOut: 7.5, priceCacheRead: 0.15 },
];

// preceptor = acompanha cada fala e decide se interrompe (muitas chamadas); feedback = o texto
// final do preceptor (uma chamada, a que mais precisa ser fiel ao que o aluno fez).
export interface AiModelsConfig {
  patient: string;
  preceptor: string;
  feedback: string;
}

// Decisão do usuário (2026-12-15, após o 2º teste): Haiku no paciente, Sonnet acompanhando o
// atendimento e Opus no feedback final (o Sonnet errou um fato no feedback; o Opus não).
export const DEFAULT_AI_MODELS: AiModelsConfig = {
  patient: 'claude-haiku-5-5', preceptor: 'claude-sonnet-5-5', feedback: 'claude-opus-5-5',
};

// Combinações comparadas no mesmo caso (o modelo menos robusto sempre no paciente).
export const COMPARISON_COMBOS: readonly (AiModelsConfig & { label: string })[] = [
  { label: 'Haiku + Sonnet + Opus', patient: 'claude-haiku-5-5', preceptor: 'claude-sonnet-5-5', feedback: 'claude-opus-5-5' },
  { label: 'Haiku + Sonnet', patient: 'claude-haiku-5-5', preceptor: 'claude-sonnet-5-5', feedback: 'claude-sonnet-5-5' },
  { label: 'Gemini Flash-Lite + Flash', patient: 'gemini-3.5-flash-lite', preceptor: 'gemini-3.8-flash', feedback: 'gemini-3.8-flash' },
];

export const USD_TO_BRL = 5.5;

export const findAiModel = (id: unknown): AiModelInfo | undefined =>
  typeof id === 'string' ? AI_MODELS.find((m) => m.id === id) : undefined;

// Documento salvo (ou ausente, ou com id que saiu da lista) → configuração válida.
export const parseAiModelsConfig = (raw: unknown): AiModelsConfig => {
  const data = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {};
  return {
    patient: findAiModel(data.patient)?.id ?? DEFAULT_AI_MODELS.patient,
    preceptor: findAiModel(data.preceptor)?.id ?? DEFAULT_AI_MODELS.preceptor,
    feedback: findAiModel(data.feedback)?.id ?? DEFAULT_AI_MODELS.feedback,
  };
};

export interface TokenUsage {
  input: number; // tokens de entrada cobrados a preço cheio (inclui escrita de cache)
  cacheRead: number;
  output: number; // inclui o raciocínio interno, que também é cobrado como saída
}

export const emptyUsage = (): TokenUsage => ({ input: 0, cacheRead: 0, output: 0 });

export const addUsage = (a: TokenUsage, b: TokenUsage): TokenUsage => ({
  input: a.input + b.input,
  cacheRead: a.cacheRead + b.cacheRead,
  output: a.output + b.output,
});

// Estimativa em US$; a escrita de cache da Anthropic (1,25x) é tratada como entrada comum,
// diferença desprezível no tamanho destes prompts.
export const estimateCostUsd = (modelId: string, usage: TokenUsage): number => {
  const model = findAiModel(modelId);
  if (!model) return 0;
  return (usage.input * model.priceIn + usage.cacheRead * model.priceCacheRead + usage.output * model.priceOut) / 1_000_000;
};

export const formatBrl = (usd: number): string =>
  (usd * USD_TO_BRL).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2, maximumFractionDigits: 3 });
