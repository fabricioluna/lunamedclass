import { accessErrorFrom, aiHeaders } from './aiService';
import type { Question, SubareaConhecimento } from '../types';
import type { ClassificationSuggestion } from '../utils/classification';

export interface SuggestionResult {
  suggestions: (ClassificationSuggestion | null)[]; // mesma ordem das questões enviadas
  costUsd: number;
}

export const suggestClassification = async (
  questions: Question[],
  discipline: string,
  subareas: SubareaConhecimento[]
): Promise<SuggestionResult> => {
  const response = await fetch('/api/classificar', {
    method: 'POST',
    headers: await aiHeaders(),
    body: JSON.stringify({
      discipline,
      items: questions.map((q) => ({ question: q.q, answer: q.options[q.answer] ?? '', theme: q.theme })),
      subareas,
    }),
    signal: AbortSignal.timeout(120_000),
  });
  if (response.status === 401 || response.status === 403) throw await accessErrorFrom(response);
  const body = (await response.json().catch(() => null)) as (Partial<SuggestionResult> & { error?: string }) | null;
  if (!response.ok || !Array.isArray(body?.suggestions)) throw new Error(body?.error || `Erro ${response.status}`);
  return { suggestions: body.suggestions, costUsd: body.costUsd ?? 0 };
};
