import { describe, expect, it } from 'vitest';
import { UBS_HIPERTENSAO, buildPatientSystem, buildPreceptorSystem, findSimCase, formatTranscript, sanitizeHistory } from './simCase';
import { COMPARISON_CASE_ID } from '../../utils/simComparison';

describe('ficha do caso', () => {
  it('o caso da comparação existe no servidor', () => {
    expect(findSimCase(COMPARISON_CASE_ID)).toBe(UBS_HIPERTENSAO);
    expect(findSimCase('outro')).toBeUndefined();
    expect(findSimCase(undefined)).toBeUndefined();
  });

  it('o paciente não recebe o diagnóstico nem o roteiro', () => {
    const system = buildPatientSystem(UBS_HIPERTENSAO);
    expect(system).toContain('José Carlos');
    expect(system).not.toContain('Diagnóstico');
    expect(system).not.toContain('168x104');
    expect(system).not.toContain(UBS_HIPERTENSAO.roteiro[0]);
  });

  it('o preceptor recebe a verdade clínica e o roteiro numerado', () => {
    const system = buildPreceptorSystem(UBS_HIPERTENSAO);
    expect(system).toContain('Diagnóstico');
    expect(system).toContain(`1. ${UBS_HIPERTENSAO.roteiro[0]}`);
  });
});

describe('sanitizeHistory', () => {
  const ok = [
    { role: 'student', text: ' Bom dia ' },
    { role: 'patient', text: 'Bom dia, doutor' },
    { role: 'student', text: 'O que houve?' },
  ];

  it('aceita histórico alternado começando pelo aluno, aparando espaços', () => {
    expect(sanitizeHistory(ok)?.[0]).toEqual({ role: 'student', text: 'Bom dia' });
  });

  it('recusa formato errado', () => {
    expect(sanitizeHistory([])).toBeNull();
    expect(sanitizeHistory('x')).toBeNull();
    expect(sanitizeHistory([{ role: 'patient', text: 'oi' }])).toBeNull();
    expect(sanitizeHistory([{ role: 'student', text: 'a' }, { role: 'student', text: 'b' }])).toBeNull();
    expect(sanitizeHistory([{ role: 'student', text: '   ' }])).toBeNull();
    expect(sanitizeHistory([{ role: 'student', text: 'x'.repeat(1501) }])).toBeNull();
    expect(sanitizeHistory(Array.from({ length: 61 }, (_, i) => ({ role: i % 2 ? 'patient' : 'student', text: 'a' })))).toBeNull();
  });

  it('formatTranscript usa o nome do paciente', () => {
    expect(formatTranscript(UBS_HIPERTENSAO, sanitizeHistory(ok)!)).toBe('Estudante: Bom dia\nJosé Carlos: Bom dia, doutor\nEstudante: O que houve?');
  });
});
