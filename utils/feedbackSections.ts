// Feedback do preceptor organizado em seções fixas (pedido do usuário em 2026-12-15: mais bonito e
// organizado, na tela e em PDF). O prompt pede exatamente estes títulos; aqui o texto vira seções
// com tópicos, e cada seção ganha a sua cor. Um feedback fora do formato vira uma seção só.

export type FeedbackKind = 'bem' | 'faltou' | 'perigo' | 'proximo' | 'geral';

export const FEEDBACK_HEADINGS: readonly { kind: Exclude<FeedbackKind, 'geral'>; title: string }[] = [
  { kind: 'bem', title: 'O que foi bem' },
  { kind: 'faltou', title: 'O que faltou' },
  { kind: 'perigo', title: 'Condutas perigosas ou incompletas' },
  { kind: 'proximo', title: 'Para o próximo atendimento' },
];

export interface FeedbackSection {
  kind: FeedbackKind;
  title: string;
  items: string[]; // tópicos; podem ter **negrito**
}

const fold = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

const headingKind = (title: string): Exclude<FeedbackKind, 'geral'> | null => {
  const t = fold(title);
  if (t.includes('foi bem') || t.includes('pontos fortes')) return 'bem';
  if (t.includes('faltou') || t.includes('melhorar')) return 'faltou';
  if (t.includes('perigos') || t.includes('incomplet') || t.includes('seguranca')) return 'perigo';
  if (t.includes('proximo') || t.includes('sugest')) return 'proximo';
  return null;
};

// "## Título", "**Título**", "1. Título" ou "Título:" sozinhos na linha contam como título.
const asHeading = (line: string): string | null => {
  const m =
    line.match(/^#{1,6}\s+(.+?)\s*:?\s*$/) ??
    line.match(/^\*\*([^*]+?)\*\*\s*:?\s*$/) ??
    line.match(/^\d+[.)]\s+\**([^*]+?)\**\s*:?\s*$/) ??
    line.match(/^([^.!?:]{3,60}):$/);
  if (!m) return null;
  const title = m[1].replace(/\*\*/g, '').trim();
  return headingKind(title) ? title : line.startsWith('#') ? title : null;
};

export const parseFeedback = (text: string): FeedbackSection[] => {
  const sections: FeedbackSection[] = [];
  let current: FeedbackSection | null = null;
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    const heading = asHeading(line);
    if (heading) {
      const kind = headingKind(heading) ?? 'geral';
      const known = FEEDBACK_HEADINGS.find((h) => h.kind === kind);
      current = { kind, title: known?.title ?? heading, items: [] };
      sections.push(current);
      continue;
    }
    if (!current) {
      current = { kind: 'geral', title: 'Feedback', items: [] };
      sections.push(current);
    }
    current.items.push(line.replace(/^([-*•]|\d+[.)])\s+/, ''));
  }
  return sections.filter((s) => s.items.length > 0);
};

// Trechos de um tópico, com o que está entre ** marcado como negrito.
export const boldSpans = (text: string): { text: string; bold: boolean }[] =>
  text
    .split(/(\*\*[^*]+\*\*)/g)
    .filter(Boolean)
    .map((part) => (part.startsWith('**') && part.endsWith('**') ? { text: part.slice(2, -2), bold: true } : { text: part, bold: false }));
