import type { ReportReason, ReportSource } from '../types';

export const REPORT_REASONS: { id: ReportReason; label: string }[] = [
  { id: 'answer', label: 'O gabarito parece errado' },
  { id: 'text', label: 'Texto confuso ou com erro de escrita' },
  { id: 'outdated', label: 'Conteúdo desatualizado' },
  { id: 'image', label: 'Problema na imagem' },
  { id: 'other', label: 'Outro motivo' },
];

export const REPORT_SOURCES: Record<ReportSource, string> = {
  bank: 'Banco VIP',
  discipline: 'Simulado da disciplina',
  osce: 'OSCE',
};

// Limites iguais aos de firestore.rules.
export const MAX_REPORT_COMMENT = 1000;
export const MAX_REPORT_TEXT = 300;
