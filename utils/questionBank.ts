import type { BankDifficulty, BankQuestion, BankQuestionType, SubareaConhecimento } from '../types';

// Banco de questões VIP. O aluno nunca baixa o banco inteiro: lê um índice leve (1 documento) para
// montar o treino e depois só as questões escolhidas. O progresso dele também é 1 documento.
// Sem agendamento, revisão programada ou lembrete, por decisão do usuário (D12): as pilhas são
// filtros que o aluno abre quando quer.

export const BANK_TYPES: { id: BankQuestionType; label: string }[] = [
  { id: 'diagnosis', label: 'Diagnóstico' },
  { id: 'management', label: 'Conduta' },
  { id: 'exam', label: 'Exames' },
  { id: 'concept', label: 'Conceito' },
];

export const BANK_DIFFICULTIES: { id: BankDifficulty; label: string }[] = [
  { id: 1, label: 'Fácil' },
  { id: 2, label: 'Média' },
  { id: 3, label: 'Difícil' },
];

export const isBankType = (value: unknown): value is BankQuestionType => BANK_TYPES.some((t) => t.id === value);
export const isBankDifficulty = (value: unknown): value is BankDifficulty => value === 1 || value === 2 || value === 3;

export const emptyBankQuestion = (id: string, now: number): BankQuestion => ({
  id, status: 'draft', version: 1, areaId: '', subareaId: '', theme: '', type: 'diagnosis', difficulty: 2,
  q: '', options: ['', '', '', ''], answer: 0, explanation: '', optionNotes: ['', '', '', ''], references: [],
  aiAssisted: false, createdAt: now, updatedAt: now,
});

// === Índice e progresso ===
// Cada item vira um texto só, e não um objeto: o Firestore limita as entradas de índice por
// documento, e objetos com vários campos estourariam o limite com poucos milhares de questões.

export interface BankIndexEntry {
  id: string;
  version: number;
  areaId: string;
  subareaId: string;
  type: BankQuestionType;
  difficulty: BankDifficulty;
  theme: string;
}

export const encodeIndexEntry = (q: Pick<BankQuestion, 'version' | 'areaId' | 'subareaId' | 'type' | 'difficulty' | 'theme'>): string =>
  [q.version, q.areaId, q.subareaId, q.type, q.difficulty, q.theme].join('|');

export const parseBankIndex = (raw: unknown): BankIndexEntry[] => {
  if (typeof raw !== 'object' || raw === null) return [];
  return Object.entries(raw).flatMap(([id, value]) => {
    if (typeof value !== 'string') return [];
    const [version, areaId, subareaId, type, difficulty, ...theme] = value.split('|');
    const level = Number(difficulty);
    if (!Number.isInteger(Number(version)) || !areaId || !subareaId || !isBankType(type) || !isBankDifficulty(level)) return [];
    return [{ id, version: Number(version), areaId, subareaId, type, difficulty: level, theme: theme.join('|') }];
  });
};

export type Confidence = 'sure' | 'doubt' | 'guess';
const CONFIDENCE_CODES: Record<Confidence, string> = { sure: 's', doubt: 'd', guess: 'g' };

export interface BankAnswerState {
  version: number;
  seen: number;
  correct: number;
  lastCorrect: boolean;
  confidence: Confidence | null; // no simulado não se pergunta
}

export interface BankProgress {
  answers: Record<string, BankAnswerState>;
  marked: Record<string, true>;
}

export const emptyBankProgress = (): BankProgress => ({ answers: {}, marked: {} });

export const encodeAnswer = (a: BankAnswerState): string =>
  [a.version, a.seen, a.correct, a.lastCorrect ? 1 : 0, a.confidence ? CONFIDENCE_CODES[a.confidence] : ''].join('|');

export const parseBankProgress = (raw: unknown): BankProgress => {
  const data = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {};
  const progress = emptyBankProgress();
  for (const [id, value] of Object.entries((data.answers ?? {}) as Record<string, unknown>)) {
    if (typeof value !== 'string') continue;
    const [version, seen, correct, last, code] = value.split('|');
    const numbers = [version, seen, correct].map(Number);
    if (numbers.some((n) => !Number.isInteger(n))) continue;
    const confidence = (Object.keys(CONFIDENCE_CODES) as Confidence[]).find((c) => CONFIDENCE_CODES[c] === code) ?? null;
    progress.answers[id] = { version: numbers[0], seen: numbers[1], correct: numbers[2], lastCorrect: last === '1', confidence };
  }
  for (const [id, value] of Object.entries((data.marked ?? {}) as Record<string, unknown>)) {
    if (value === true) progress.marked[id] = true;
  }
  return progress;
};

// Resposta a uma versão antiga não vale mais: a correção mudou a questão.
export const currentAnswer = (entry: Pick<BankIndexEntry, 'id' | 'version'>, progress: BankProgress): BankAnswerState | null => {
  const answer = progress.answers[entry.id];
  return answer && answer.version === entry.version ? answer : null;
};

export const nextAnswerState = (
  previous: BankAnswerState | null,
  version: number,
  isCorrect: boolean,
  confidence: Confidence | null
): BankAnswerState => ({
  version,
  seen: (previous?.seen ?? 0) + 1,
  correct: (previous?.correct ?? 0) + (isCorrect ? 1 : 0),
  lastCorrect: isCorrect,
  confidence,
});

// === Montagem do treino ===

export type BankPile = 'all' | 'unseen' | 'review' | 'marked';

export const BANK_PILES: { id: BankPile; label: string }[] = [
  { id: 'all', label: 'Todas' },
  { id: 'unseen', label: 'Ainda não respondi' },
  { id: 'review', label: 'Errei ou chutei' },
  { id: 'marked', label: 'Marcadas' },
];

const inPile = (entry: BankIndexEntry, progress: BankProgress, pile: BankPile): boolean => {
  if (pile === 'all') return true;
  if (pile === 'marked') return progress.marked[entry.id] === true;
  const answer = currentAnswer(entry, progress);
  if (pile === 'unseen') return answer === null;
  return answer !== null && (!answer.lastCorrect || answer.confidence === 'guess');
};

export interface BankFilters {
  areaIds: string[];
  subareaIds: string[];
  types: BankQuestionType[];
  difficulties: BankDifficulty[];
  pile: BankPile;
}

export const NO_BANK_FILTERS: BankFilters = { areaIds: [], subareaIds: [], types: [], difficulties: [], pile: 'all' };

// Lista vazia = sem filtro. A subárea escolhida só restringe a própria área: marcar "Cardiologia"
// junto com a área Pediatria traz cardiologia e toda a pediatria.
export const filterBank = (entries: readonly BankIndexEntry[], progress: BankProgress, filters: BankFilters): BankIndexEntry[] =>
  entries.filter((e) => {
    if (filters.areaIds.length > 0 && !filters.areaIds.includes(e.areaId)) return false;
    const chosenInArea = entries.some((x) => x.areaId === e.areaId && filters.subareaIds.includes(x.subareaId));
    if (chosenInArea && !filters.subareaIds.includes(e.subareaId)) return false;
    if (filters.types.length > 0 && !filters.types.includes(e.type)) return false;
    if (filters.difficulties.length > 0 && !filters.difficulties.includes(e.difficulty)) return false;
    return inPile(e, progress, filters.pile);
  });

export const shuffle = <T>(items: readonly T[], random: () => number = Math.random): T[] => {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
};

// "10 questões agora": primeiro o que nunca viu, depois o que errou ou chutou, depois o resto.
export const pickQuick = (entries: readonly BankIndexEntry[], progress: BankProgress, count: number, random?: () => number): BankIndexEntry[] => {
  const rank = (e: BankIndexEntry) => (inPile(e, progress, 'unseen') ? 0 : inPile(e, progress, 'review') ? 1 : 2);
  return shuffle(entries, random).sort((a, b) => rank(a) - rank(b)).slice(0, count);
};

// Simulado: reveza entre as áreas, para nenhuma dominar a prova só por ter mais questões
// cadastradas. O Inep não publica quantas questões cada área tem no Enamed.
export const pickBalanced = (entries: readonly BankIndexEntry[], count: number, random?: () => number): BankIndexEntry[] => {
  const byArea = new Map<string, BankIndexEntry[]>();
  shuffle(entries, random).forEach((e) => byArea.set(e.areaId, [...(byArea.get(e.areaId) ?? []), e]));
  const queues = shuffle([...byArea.values()], random);
  const picked: BankIndexEntry[] = [];
  while (picked.length < count && queues.some((q) => q.length > 0)) {
    for (const queue of queues) {
      const next = queue.shift();
      if (next && picked.length < count) picked.push(next);
    }
  }
  return shuffle(picked, random);
};

// Tempo de referência do Enamed 2026: 100 questões em 5 horas.
export const SECONDS_PER_QUESTION = 180;

// === Sessão em andamento (guardada no navegador para sobreviver a uma atualização da página) ===

export interface BankSession {
  mode: 'study' | 'exam';
  title: string;
  ids: string[];
  versions: Record<string, number>;
  answers: Record<string, number>;
  startedAt: number;
}

export const parseBankSession = (json: string | null): BankSession | null => {
  if (!json) return null;
  try {
    const s = JSON.parse(json) as Partial<BankSession> | null;
    const isMap = (v: unknown) => typeof v === 'object' && v !== null && Object.values(v).every((n) => typeof n === 'number');
    const valid = !!s && (s.mode === 'study' || s.mode === 'exam') && typeof s.title === 'string'
      && Array.isArray(s.ids) && s.ids.length > 0 && s.ids.every((id) => typeof id === 'string')
      && isMap(s.versions) && isMap(s.answers) && typeof s.startedAt === 'number';
    return valid ? (s as BankSession) : null;
  } catch {
    return null;
  }
};

// === Revisão antes de publicar (admin) ===

const filled = (text: string) => text.trim() !== '';

// Tudo que impede publicar, em frases para o admin. Vazio = pode publicar.
export const publishProblems = (q: BankQuestion, subareas: readonly SubareaConhecimento[]): string[] => {
  const problems: string[] = [];
  if (!subareas.some((s) => s.id === q.subareaId)) problems.push('Escolha a subárea.');
  if (!filled(q.theme)) problems.push('Informe o tema.');
  if (q.q.trim().length < 20) problems.push('Escreva o enunciado.');
  if (q.options.length !== 4 || !q.options.every(filled)) problems.push('Preencha as 4 alternativas.');
  else if (new Set(q.options.map(normalizeText)).size !== 4) problems.push('Há alternativas repetidas.');
  if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer > 3) problems.push('Marque a alternativa correta.');
  if (!filled(q.explanation)) problems.push('Escreva a explicação da resposta.');
  if (q.options.some((_, i) => i !== q.answer && !filled(q.optionNotes[i] ?? ''))) problems.push('Explique por que cada alternativa errada está errada.');
  if (!q.references.some((r) => filled(r.text) && r.year !== null)) problems.push('Informe ao menos uma referência com o ano.');
  return problems;
};

const normalizeText = (text: string): string =>
  text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

const wordSet = (text: string) => new Set(normalizeText(text).split(' ').filter((w) => w.length > 3));

// Enunciado muito parecido com um já cadastrado: só avisa, quem decide é o admin.
export const findSimilar = <T extends { id: string; q: string }>(id: string, text: string, others: readonly T[]): T | null => {
  const words = wordSet(text);
  if (words.size < 6) return null;
  let best: { item: T; score: number } | null = null;
  for (const item of others) {
    if (item.id === id) continue;
    const other = wordSet(item.q);
    const shared = [...words].filter((w) => other.has(w)).length;
    const score = shared / (words.size + other.size - shared);
    if (score >= 0.6 && (!best || score > best.score)) best = { item, score };
  }
  return best?.item ?? null;
};
