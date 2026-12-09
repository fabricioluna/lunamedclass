import { emptyItem, newId, type Roteiro, type RoteiroHint, type RoteiroImage, type RoteiroSection } from './roteiro';

// Duplicar roteiro da turma, modelos do admin e banco público (item 6.26, Fase 4). Regras puras.

// Seções copiadas para outro dono: ids novos (seção e item) e fotos trocadas pelos registros do
// novo dono (`imageIdMap`: id antigo → id no banco de quem duplicou). Foto sem par sai do item.
export const copySections = (
  sections: RoteiroSection[],
  ownerId: string,
  imageIdMap: Map<string, string>
): RoteiroSection[] =>
  sections.map((section, order) => ({
    id: newId(),
    ownerId,
    title: section.title,
    order,
    items: section.items.map((item) => ({
      ...item,
      id: newId(),
      hints: item.hints.map((h) => ({ ...h })),
      images: item.images
        .filter((ref) => imageIdMap.has(ref.imageId))
        .map((ref) => ({ imageId: imageIdMap.get(ref.imageId)!, marks: ref.marks.map((m) => ({ ...m, points: [...m.points] })) })),
    })),
  }));

export const roteiroIndex = (sections: Pick<RoteiroSection, 'id' | 'title'>[]): Roteiro['sections'] =>
  sections.map(({ id, title }) => ({ id, title }));

// Foto já no banco de quem duplica (mesmo arquivo, ou o próprio registro) não vira referência nova.
export const findOwnEquivalent = (source: RoteiroImage, mine: RoteiroImage[]): RoteiroImage | undefined =>
  mine.find((m) => m.id === source.id || m.storagePath === source.storagePath || (!!source.hash && m.hash === source.hash));

// Modelo do admin: só texto (seções, itens, pergunta, dicas) — sem fotos e sem marcações.
export interface RoteiroModelItem {
  answer: string;
  question: string;
  hints: RoteiroHint[];
}

export interface RoteiroModel {
  id: string;
  title: string;
  area?: string;
  periodId?: string;
  disciplineId?: string;
  hintTypes: string[];
  sections: { title: string; items: RoteiroModelItem[] }[];
  updatedAt: number;
}

export const modelFromRoteiro = (roteiro: Roteiro, sections: RoteiroSection[], now: number): RoteiroModel => ({
  id: roteiro.id,
  title: roteiro.title.trim(),
  area: roteiro.area ?? 'anatomia',
  periodId: roteiro.periodId ?? '',
  disciplineId: roteiro.disciplineId ?? '',
  hintTypes: roteiro.hintTypes,
  sections: sections.map((s) => ({
    title: s.title,
    items: s.items
      .filter((i) => i.answer.trim())
      .map((i) => ({ answer: i.answer.trim(), question: i.question.trim(), hints: i.hints.map((h) => ({ type: h.type, text: h.text })) })),
  })),
  updatedAt: now,
});

export const sectionsFromModel = (model: RoteiroModel, ownerId: string): RoteiroSection[] =>
  model.sections.map((s, order) => ({
    id: newId(),
    ownerId,
    title: s.title,
    order,
    items: s.items.map((i) => ({
      ...emptyItem(model.hintTypes),
      answer: i.answer,
      question: i.question,
      hints: [0, 1, 2].map((k) => ({ type: i.hints[k]?.type ?? model.hintTypes[k] ?? '', text: i.hints[k]?.text ?? '' })),
    })),
  }));

export const countModelItems = (model: Pick<RoteiroModel, 'sections'>) =>
  model.sections.reduce((sum, s) => sum + s.items.length, 0);

// Banco público: uma entrada por (foto, item) — a mesma foto pode mostrar estruturas diferentes.
export interface PublicBankEntry {
  id: string;
  ownerId: string;
  imageId: string;
  storagePath: string;
  width: number;
  height: number;
  answer: string;
  roteiroId: string;
  roteiroTitle: string;
  sectionTitle: string;
  area?: string;
  periodId?: string;
  disciplineId?: string;
  createdAt: number;
}

export const publicBankEntryId = (imageId: string, itemId: string) => `${imageId}_${itemId}`;

// Busca sem acento e sem diferenciar maiúsculas, em estrutura, roteiro e seção; todas as palavras
// precisam aparecer ("ilíaca espinha" acha "Espinha ilíaca anterossuperior").
export const normalizeSearch = (text: string) =>
  text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

export const matchesBankSearch = (entry: Pick<PublicBankEntry, 'answer' | 'roteiroTitle' | 'sectionTitle'>, search: string) => {
  const words = normalizeSearch(search).split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const haystack = normalizeSearch(`${entry.answer} ${entry.roteiroTitle} ${entry.sectionTitle}`);
  return words.every((w) => haystack.includes(w));
};

// Agrupa por roteiro para a tela ("organizado por roteiro").
export const groupBankByRoteiro = (entries: PublicBankEntry[]): { title: string; entries: PublicBankEntry[] }[] => {
  const groups = new Map<string, { title: string; entries: PublicBankEntry[] }>();
  for (const entry of entries) {
    const key = `${entry.ownerId}/${entry.roteiroId}`;
    if (!groups.has(key)) groups.set(key, { title: entry.roteiroTitle || 'Sem título', entries: [] });
    groups.get(key)!.entries.push(entry);
  }
  return [...groups.values()];
};
