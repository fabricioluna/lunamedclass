import { describe, expect, it } from 'vitest';
import {
  attendanceId, casesWithExamImages, checkAttendance, costMicroUsd, DEFAULT_MONTHLY_LIMIT, examHasImage, FEEDBACK_CAP_MICRO_USD,
  isAttendanceIdOf, parseAttendance, parseMonthlyLimit, TURN_CAP_MICRO_USD, usageCount, usagePath,
} from './plantao';
import { SIM_CASE_IMAGES } from '../../utils/simImages';
import { USD_TO_BRL } from '../../utils/aiModels';

const NOW = Date.UTC(2026, 11, 16, 12);
const open = { uid: 'u1', caseId: 'c1', status: 'open', costMicroUsd: 0 };

describe('Plantão Virtual no servidor', () => {
  it('monta os caminhos do mês e reconhece só atendimentos do próprio aluno', () => {
    expect(usagePath('u1', NOW)).toBe('plantaoUsage/u1_2026-12');
    expect(attendanceId('u1', NOW, 3)).toBe('u1_2026-12_3');
    expect(isAttendanceIdOf('u1_2026-12_3', 'u1')).toBe(true);
    expect(isAttendanceIdOf('u2_2026-12_3', 'u1')).toBe(false);
    expect(isAttendanceIdOf('u1_2026-12_3/../x', 'u1')).toBe(false);
    expect(isAttendanceIdOf(undefined, 'u1')).toBe(false);
  });

  it('lê o uso do mês e o limite configurado, com 10 como padrão', () => {
    expect(usageCount(null)).toBe(0);
    expect(usageCount({ count: { integerValue: '4' } })).toBe(4);
    expect(parseMonthlyLimit(null)).toBe(DEFAULT_MONTHLY_LIMIT);
    expect(DEFAULT_MONTHLY_LIMIT).toBe(10);
    expect(parseMonthlyLimit({ monthlyLimit: { integerValue: '20' } })).toBe(20);
    expect(parseMonthlyLimit({ monthlyLimit: { stringValue: 'x' } })).toBe(10);
  });

  it('teto de R$ 1,00: falas param em R$ 0,65 e o feedback ainda cabe até R$ 1,00', () => {
    expect(TURN_CAP_MICRO_USD / 1e6 * USD_TO_BRL).toBeCloseTo(0.65, 3);
    expect(FEEDBACK_CAP_MICRO_USD / 1e6 * USD_TO_BRL).toBeCloseTo(1, 3);
    const spent = { ...open, costMicroUsd: TURN_CAP_MICRO_USD };
    expect(checkAttendance(open, 'u1', 'c1', false)).toBe('ok');
    expect(checkAttendance(spent, 'u1', 'c1', false)).toBe('over-budget');
    expect(checkAttendance(spent, 'u1', 'c1', true)).toBe('ok');
    expect(checkAttendance({ ...open, costMicroUsd: FEEDBACK_CAP_MICRO_USD }, 'u1', 'c1', true)).toBe('over-budget');
    expect(checkAttendance({ ...open, status: 'done' }, 'u1', 'c1', true)).toBe('closed');
    expect(checkAttendance(open, 'u2', 'c1', false)).toBe('not-found');
    expect(checkAttendance(open, 'u1', 'outro', false)).toBe('not-found');
    expect(checkAttendance(null, 'u1', 'c1', false)).toBe('not-found');
  });

  it('lê o documento do atendimento e calcula o custo em micro-dólares', () => {
    expect(parseAttendance({
      uid: { stringValue: 'u1' }, caseId: { stringValue: 'c1' }, status: { stringValue: 'open' }, costMicroUsd: { integerValue: '120' },
    })).toEqual({ ...open, costMicroUsd: 120 });
    expect(parseAttendance({ uid: { stringValue: 'u1' } })).toBeNull();
    expect(costMicroUsd('claude-opus-5-5', { input: 1_000_000, cacheRead: 0, output: 0 })).toBe(4_000_000);
  });

  it('os exames com imagem no servidor batem com as imagens da tela', () => {
    for (const [caseId, img] of Object.entries(SIM_CASE_IMAGES)) {
      expect([...(casesWithExamImages()[caseId] ?? [])].sort(), caseId).toEqual(Object.keys(img.exams).sort());
    }
    expect(examHasImage('emerg-iam-inferior-vd', 'ecg')).toBe(true);
    expect(examHasImage('emerg-iam-inferior-vd', 'rx-torax')).toBe(false);
  });
});
