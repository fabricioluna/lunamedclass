import type { RoteiroImage, RoteiroItem, RoteiroSection } from './roteiro';

// Cotas do VIP (item 6.26, Fase 6) e o preenchimento das dicas geradas por IA.

export const AI_MONTHLY_LIMIT = 100; // igual a firestore.rules (aiUsage) e api/_lib/roteiroAi.ts
export const STORAGE_QUOTA_BYTES = 200 * 1024 * 1024;
export const MAX_HINT_ITEMS_PER_CALL = 40; // igual a api/_lib/roteiroAi.ts

// Mês UTC, como a regra (request.time) e o servidor.
export const aiUsageDocId = (uid: string, now: Date) => `${uid}_${now.toISOString().slice(0, 7)}`;

// Só as fotos tiradas pelo aluno ocupam a cota; referência (foto de outro) não ocupa.
export const ownStorageBytes = (images: Pick<RoteiroImage, 'sizeBytes' | 'fileOwnerId'>[]) =>
  images.reduce((sum, i) => sum + (i.fileOwnerId ? 0 : i.sizeBytes), 0);

export const formatMb = (bytes: number) => `${(bytes / (1024 * 1024)).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB`;

// IA só para itens com nome e sem nenhuma dica escrita — nunca sobrescreve o que o aluno fez.
export const itemsNeedingHints = (section: Pick<RoteiroSection, 'items'>): RoteiroItem[] =>
  section.items.filter((i) => i.answer.trim() && i.hints.every((h) => !h.text.trim()));

export interface GeneratedHints {
  question: string;
  hints: { type: string; text: string }[];
}

export const applyGeneratedHints = (item: RoteiroItem, generated: GeneratedHints): RoteiroItem => ({
  ...item,
  question: item.question.trim() ? item.question : generated.question,
  hints: item.hints.map((h, k) => {
    const g = generated.hints[k];
    return !h.text.trim() && g?.text ? { type: g.type || h.type, text: g.text } : h;
  }),
});
