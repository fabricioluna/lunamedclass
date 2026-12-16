// "Pedir ajuda ao preceptor" (pedido do usuário em 2026-12-15): a dica vira um evento da conversa,
// para o feedback saber que o aluno pediu ajuda. Sem imports porque o servidor (/api/simulado)
// também usa: ele confere o teto de ajudas por atendimento.
export const MAX_FREE_HELPS = 5;
export const HELP_PREFIX = 'Ajuda do preceptor (pedida pelo aluno)';

export const isHelpEvent = (event: string): boolean => event.startsWith(HELP_PREFIX);

// Conta pelas anotações, que guardam o atendimento inteiro: antes a tela contava só falas e
// pendentes, e o contador zerava quando o encerramento movia a ajuda pendente para as anotações.
export const countHelpNotes = (notes: readonly { kind: string; text: string }[]): number =>
  notes.filter((n) => n.kind === 'event' && isHelpEvent(n.text)).length;
