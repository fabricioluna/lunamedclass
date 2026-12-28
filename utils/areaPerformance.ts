import type { QuizResult, SubareaConhecimento } from '../types';
import { AREAS_CONHECIMENTO } from './classification';
import { currentAnswer, type BankIndexEntry, type BankProgress } from './questionBank';

// Desempenho por área e subárea, com a mesma forma para os simulados das disciplinas e para o banco
// VIP. Os dois são calculados separados: são provas diferentes e somar esconderia onde está o erro.

export interface PerformanceRow {
  id: string;
  label: string;
  correct: number;
  total: number;
}

export interface AreaPerformance extends PerformanceRow {
  subareas: PerformanceRow[];
}

export interface AreaAnswer {
  areaId: string;
  subareaId?: string;
  correct: number;
  total: number;
}

export const MIN_ANSWERS_TO_JUDGE = 5;

export const percent = ({ correct, total }: Pick<PerformanceRow, 'correct' | 'total'>): number =>
  total > 0 ? Math.round((correct / total) * 100) : 0;

// Da pior para a melhor, mas área com poucas respostas vai para o fim: 0 de 1 não é ponto fraco.
const byWeakness = (a: PerformanceRow, b: PerformanceRow) =>
  Number(a.total < MIN_ANSWERS_TO_JUDGE) - Number(b.total < MIN_ANSWERS_TO_JUDGE) || percent(a) - percent(b) || b.total - a.total;

export const performanceByArea = (answers: readonly AreaAnswer[], subareas: readonly SubareaConhecimento[]): AreaPerformance[] =>
  AREAS_CONHECIMENTO.flatMap((area) => {
    const ofArea = answers.filter((a) => a.areaId === area.id);
    if (ofArea.length === 0) return [];
    const sum = (list: AreaAnswer[]) => ({
      correct: list.reduce((n, a) => n + a.correct, 0),
      total: list.reduce((n, a) => n + a.total, 0),
    });
    const rows = subareas.filter((s) => s.areaId === area.id).flatMap((s) => {
      const list = ofArea.filter((a) => a.subareaId === s.id);
      return list.length > 0 ? [{ id: s.id, label: s.label, ...sum(list) }] : [];
    });
    return [{ id: area.id, label: area.label, ...sum(ofArea), subareas: rows.sort(byWeakness) }];
  }).sort(byWeakness);

// Só as respostas que têm área gravada: as anteriores à classificação da questão não entram.
export const answersFromResults = (results: readonly QuizResult[]): AreaAnswer[] =>
  results.filter((r) => r.type === 'teorico').flatMap((r) => (r.details ?? []).flatMap((d) =>
    d.areaId ? [{ areaId: d.areaId, subareaId: d.subareaId, correct: d.isCorrect ? 1 : 0, total: 1 }] : []));

export const answersFromBank = (entries: readonly BankIndexEntry[], progress: BankProgress): AreaAnswer[] =>
  entries.flatMap((e) => {
    const answer = currentAnswer(e, progress);
    return answer ? [{ areaId: e.areaId, subareaId: e.subareaId, correct: answer.correct, total: answer.seen }] : [];
  });
