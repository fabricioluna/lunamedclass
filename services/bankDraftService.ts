import { accessErrorFrom, aiHeaders } from './aiService';
import type { BankDifficulty, BankQuestionType, BankReference } from '../types';

export interface BankDraftInput {
  area: string;
  subarea: string;
  theme: string;
  type: BankQuestionType;
  difficulty: BankDifficulty;
  count: number;
  source: string;
  avoid: string[];
}

export interface BankDraftResult {
  theme: string;
  q: string;
  options: string[];
  answer: number;
  explanation: string;
  optionNotes: string[];
  references: BankReference[];
}

export const requestBankDrafts = async (input: BankDraftInput): Promise<{ drafts: BankDraftResult[]; costUsd: number }> => {
  const response = await fetch('/api/banco-rascunho', {
    method: 'POST',
    headers: await aiHeaders(),
    body: JSON.stringify(input),
    signal: AbortSignal.timeout(280_000),
  });
  if (response.status === 401 || response.status === 403) throw await accessErrorFrom(response);
  const body = (await response.json().catch(() => null)) as { drafts?: BankDraftResult[]; costUsd?: number; error?: string } | null;
  if (!response.ok || !Array.isArray(body?.drafts)) throw new Error(body?.error || `Erro ${response.status}`);
  return { drafts: body.drafts, costUsd: body.costUsd ?? 0 };
};
