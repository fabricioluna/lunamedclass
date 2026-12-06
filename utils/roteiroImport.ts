import { emptyItem, newId, type RoteiroSection } from './roteiro';

// Importar roteiro de PDF ou texto (item 6.26, Fase 5). O texto sai do PDF no navegador; a IA
// (1 chamada, só texto) devolve seções + nomes das estruturas; o aluno revisa antes de criar.
// Sem IA: "uma estrutura por linha", com títulos de seção reconhecidos pelo formato.

export const MAX_IMPORT_CHARS = 30_000; // ~7 mil tokens de entrada: um roteiro de várias páginas
export const MIN_PDF_TEXT_CHARS = 80; // abaixo disso o PDF é imagem (escaneado/foto)
const MAX_SECTIONS = 30;
const MAX_ITEMS_PER_SECTION = 150;
const MAX_NAME = 120;
const MAX_SECTION_TITLE = 40;
const MAX_ITEM_WORDS_WITHOUT_AI = 8;

export interface ImportedSection {
  title: string;
  items: string[];
}

export interface ImportedOutline {
  title: string;
  sections: ImportedSection[];
}

const clean = (value: unknown, max: number) =>
  typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '';

// Resposta da IA (ou qualquer JSON) → esboço válido. Descarta o que não for texto, remove
// estrutura repetida na mesma seção e seção vazia, e aplica os limites.
export const sanitizeOutline = (raw: unknown): ImportedOutline | null => {
  if (!raw || typeof raw !== 'object') return null;
  const data = raw as { title?: unknown; sections?: unknown };
  if (!Array.isArray(data.sections)) return null;
  const sections: ImportedSection[] = [];
  for (const s of data.sections.slice(0, MAX_SECTIONS)) {
    if (!s || typeof s !== 'object') continue;
    const sec = s as { title?: unknown; items?: unknown };
    const seen = new Set<string>();
    const items = (Array.isArray(sec.items) ? sec.items : [])
      .map((i) => clean(i, MAX_NAME))
      .filter((i) => {
        const key = i.toLowerCase();
        if (!i || seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .slice(0, MAX_ITEMS_PER_SECTION);
    if (items.length > 0) sections.push({ title: clean(sec.title, MAX_SECTION_TITLE) || 'Seção', items });
  }
  if (sections.length === 0) return null;
  return { title: clean(data.title, 80), sections };
};

// Modelos às vezes embrulham o JSON em ```json ... ```.
export const parseModelJson = (text: string): unknown => {
  const trimmed = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  try {
    return JSON.parse(trimmed);
  } catch {
    return null;
  }
};

const BULLET = /^\s*(?:[-–—•·*▪◦]+|\(?\d{1,3}[.)-]|\(?[a-z][.)]|[ivx]{1,5}[.)])\s+/i;

// Título de seção sem IA: "## Pelve", "Pelve:", ou linha curta toda em maiúsculas ("PELVE").
const sectionTitleOf = (line: string): string | null => {
  const hash = line.match(/^#+\s*(.+)$/);
  if (hash) return hash[1].trim();
  const colon = line.match(/^(.{2,40}):$/);
  if (colon) return colon[1].trim();
  const letters = line.replace(/[^\p{L}]/gu, '');
  if (letters.length >= 3 && line.length <= 40 && letters === letters.toUpperCase() && !BULLET.test(line)) return line.trim();
  return null;
};

const toTitleCase = (title: string) =>
  title === title.toUpperCase() ? title.charAt(0) + title.slice(1).toLowerCase() : title;

export const parsePlainOutline = (text: string, title = ''): ImportedOutline | null => {
  const sections: ImportedSection[] = [];
  let current: ImportedSection | null = null;
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    const sectionTitle = sectionTitleOf(line);
    if (sectionTitle) {
      current = { title: toTitleCase(sectionTitle), items: [] };
      sections.push(current);
      continue;
    }
    if (!current) {
      current = { title: 'Geral', items: [] };
      sections.push(current);
    }
    const item = line.replace(BULLET, '');
    // Frase de texto corrido (introdução, objetivos) não é nome de estrutura.
    if (item.split(/\s+/).length > MAX_ITEM_WORDS_WITHOUT_AI) continue;
    current.items.push(item);
  }
  return sanitizeOutline({ title, sections });
};

// "Não dividir": tudo numa seção só, na ordem.
export const mergeSections = (outline: ImportedOutline): ImportedOutline =>
  sanitizeOutline({ title: outline.title, sections: [{ title: outline.title.slice(0, MAX_SECTION_TITLE) || 'Geral', items: outline.sections.flatMap((s) => s.items) }] }) ?? outline;

export const countOutlineItems = (outline: ImportedOutline) => outline.sections.reduce((n, s) => n + s.items.length, 0);

export const outlineToSections = (outline: ImportedOutline, ownerId: string, hintTypes: string[]): RoteiroSection[] =>
  outline.sections.map((s, order) => ({
    id: newId(),
    ownerId,
    title: s.title,
    order,
    items: s.items.map((answer) => ({ ...emptyItem(hintTypes), answer })),
  }));

// Texto grande demais: corta no limite (a IA vê o começo) e avisa na tela.
export const clampImportText = (text: string): { text: string; truncated: boolean } => {
  const normalized = text.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
  return normalized.length > MAX_IMPORT_CHARS
    ? { text: normalized.slice(0, MAX_IMPORT_CHARS), truncated: true }
    : { text: normalized, truncated: false };
};
