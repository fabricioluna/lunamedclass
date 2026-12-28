import type { AcademicUnit, OsceStation, Question, SimulationInfo } from '../types';
import type { VipStatus } from './vip';

// Tela inicial do admin: o que precisa de atenção e onde falta conteúdo.

export interface ContentCell {
  disciplineId: string;
  title: string;
  periodId: string;
  unit: AcademicUnit | null; // UC não se divide em N1 e N2
  questions: number;
  stations: number | null; // null = a disciplina não tem OSCE
}

export const contentMap = (
  disciplines: readonly SimulationInfo[],
  questions: readonly Question[],
  stations: readonly OsceStation[]
): ContentCell[] =>
  disciplines.flatMap((d) => {
    const units: (AcademicUnit | null)[] = d.category === 'UC' ? [null] : ['N1', 'N2'];
    return units.map((unit) => {
      const matches = (item: { disciplineId: string; unit?: AcademicUnit }) =>
        item.disciplineId === d.id && (unit === null || (item.unit ?? 'N1') === unit);
      return {
        disciplineId: d.id, title: d.title, periodId: d.periodId, unit,
        questions: questions.filter(matches).length,
        stations: d.category === 'HABMED' ? stations.filter((s) => s.mode === 'clinical' && matches(s)).length : null,
      };
    });
  });

export const isGap = (cell: ContentCell): boolean => cell.questions === 0 || cell.stations === 0;

export const VIP_WARNING_DAYS = 7;

// VIPs que vencem nos próximos dias, do mais próximo para o mais distante. Já vencido não entra.
export const vipsExpiringSoon = <T extends VipStatus>(vips: readonly T[], now: Date): (T & { validUntil: Date })[] => {
  const end = now.getTime() + VIP_WARNING_DAYS * 86_400_000;
  return vips
    .filter((v): v is T & { validUntil: Date } => !!v.validUntil && v.validUntil.getTime() > now.getTime() && v.validUntil.getTime() <= end)
    .sort((a, b) => a.validUntil.getTime() - b.validUntil.getTime());
};
