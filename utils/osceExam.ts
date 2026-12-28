import type { StaticOsceStation } from '../types';
import type { OsceScoreResult } from './osceScoring';
import { shuffle } from './questionBank';

// Modo prova: várias estações seguidas, com tempo por estação e correção só no fim.

export const EXAM_STATION_COUNTS = [3, 5, 8];
export const EXAM_MINUTES = [5, 8, 10];

export interface ExamStationResult {
  station: StaticOsceStation;
  result: OsceScoreResult;
  timeSpent: number;
}

// Temas diferentes primeiro, como na prova real; repete tema só quando não há outro.
export const pickExamStations = (stations: readonly StaticOsceStation[], count: number, random?: () => number): StaticOsceStation[] => {
  const seen = new Map<string, number>();
  return shuffle(stations, random)
    .map((station) => {
      const round = seen.get(station.theme) ?? 0;
      seen.set(station.theme, round + 1);
      return { station, round };
    })
    .sort((a, b) => a.round - b.round)
    .slice(0, count)
    .map(({ station }) => station);
};

export const examAverage = (results: readonly ExamStationResult[]): number =>
  results.length === 0 ? 0 : Math.round((results.reduce((sum, r) => sum + r.result.grade, 0) / results.length) * 10) / 10;
