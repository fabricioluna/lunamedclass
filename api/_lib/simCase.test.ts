import { describe, expect, it } from 'vitest';
import {
  EMERG_DOR_TORACICA, UBS_HIPERTENSAO, buildCheckpointSystem, buildPatientSystem, buildPreceptorSystem, findComparisonScript,
  buildHelpSystem, findSimCase, formatTranscript, parseCheckpoint, PATIENT_SILENT, patientView, sanitizeHistory, sanitizeNotes, unknownCaseExams,
} from './simCase';
import { COMPARISON_CASES, PATIENT_SILENT as CLIENT_PATIENT_SILENT, SIM_CASES } from '../../utils/simComparison';

describe('ficha do caso', () => {
  it('os 9 casos do piloto (3 por porta) existem no servidor, com exames do catálogo', () => {
    expect(SIM_CASES).toHaveLength(9);
    for (const door of ['ubs', 'emergencia', 'consultorio']) expect(SIM_CASES.filter((c) => c.door === door)).toHaveLength(3);
    for (const entry of SIM_CASES) {
      const c = findSimCase(entry.id);
      expect(c?.id, entry.id).toBe(entry.id);
      if (!c) continue;
      expect(entry.patientName, entry.id).toBe(c.patientName);
      expect(unknownCaseExams(c), c.id).toEqual([]);
      expect(c.roteiro.length).toBeGreaterThanOrEqual(8);
      expect(c.clinicalTruth).toContain('Conduta esperada');
      const patient = buildPatientSystem(c);
      expect(patient).not.toContain('Diagnóstico');
      expect(patient).not.toContain('Conduta esperada');
      expect(patient).not.toContain(c.roteiro[1]);
      expect(Boolean(findComparisonScript(c.id))).toBe(Boolean(entry.scripted));
    }
  });

  it('todo caso da comparação existe no servidor, com falas do aluno', () => {
    for (const c of COMPARISON_CASES) {
      expect(findSimCase(c.id)?.id).toBe(c.id);
      expect(findComparisonScript(c.id)?.length).toBeGreaterThan(0);
    }
    expect(findSimCase('ubs-hipertensao-adesao')).toBe(UBS_HIPERTENSAO);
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

  it('no caso difícil, o paciente recebe o segredo do Viagra (só pelo nome popular) mas não o diagnóstico', () => {
    const system = buildPatientSystem(EMERG_DOR_TORACICA);
    expect(system).toContain('Viagra');
    expect(system).not.toContain('sildenafil');
    expect(system).not.toContain('IAMCSST');
    expect(system).not.toContain('94x58');
    expect(system).toContain('Responda SÓ ao que foi perguntado');
    expect(system).toContain('agora são 21h');
    expect(findComparisonScript(EMERG_DOR_TORACICA.id)?.filter((l) => l.deviation)).toHaveLength(3);
    expect(findComparisonScript(UBS_HIPERTENSAO.id)?.filter((l) => l.deviation)).toHaveLength(1);
    expect(findComparisonScript(UBS_HIPERTENSAO.id)?.filter((l) => l.probe)).toHaveLength(1);
  });

  it('o preceptor em tempo real recebe a verdade e o formato da resposta', () => {
    const system = buildCheckpointSystem(EMERG_DOR_TORACICA);
    expect(system).toContain('IAMCSST');
    expect(system).toContain('INTERVIR:');
    expect(system).toContain('nunca revele sintomas');
    expect(system).toContain('não interrompa por falta de exame físico');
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

describe('sanitizeNotes', () => {
  it('aceita ausência, eventos e intervenções dentro das falas existentes', () => {
    expect(sanitizeNotes(undefined, 2)).toEqual([]);
    // Ajuda e feedback aceitam anotações do turno seguinte (ajuda pendente ao encerrar).
    expect(sanitizeNotes([{ turn: 2, kind: 'event', text: 'Ajuda' }], 2)).toBeNull();
    expect(sanitizeNotes([{ turn: 2, kind: 'event', text: 'Ajuda' }], 3)).toHaveLength(1);
    expect(sanitizeNotes([{ turn: 1, kind: 'event', text: ' ECG ' }], 2)).toEqual([{ turn: 1, kind: 'event', text: 'ECG' }]);
  });

  it('recusa formato errado', () => {
    expect(sanitizeNotes('x', 2)).toBeNull();
    expect(sanitizeNotes([{ turn: 2, kind: 'event', text: 'a' }], 2)).toBeNull();
    expect(sanitizeNotes([{ turn: 0, kind: 'outro', text: 'a' }], 2)).toBeNull();
    expect(sanitizeNotes([{ turn: 0.5, kind: 'event', text: 'a' }], 2)).toBeNull();
    expect(sanitizeNotes([{ turn: 0, kind: 'event', text: ' ' }], 2)).toBeNull();
  });
});

describe('transcrição com anotações', () => {
  it('evento antes da fala do aluno, intervenção depois', () => {
    const history = sanitizeHistory([
      { role: 'student', text: 'Oi' },
      { role: 'patient', text: 'Dói' },
      { role: 'student', text: 'Isordil' },
    ])!;
    const text = formatTranscript(EMERG_DOR_TORACICA, history, [
      { turn: 1, kind: 'event', text: 'PA 94x58' },
      { turn: 1, kind: 'preceptor', text: 'E a pressão?' },
    ]);
    expect(text).toBe('Estudante: Oi\nAntônio: Dói\n[Sistema] PA 94x58\nEstudante: Isordil\nPreceptor (interveio): E a pressão?');
  });
});

describe('parseCheckpoint', () => {
  it('OK deixa seguir; INTERVIR traz a mensagem', () => {
    expect(parseCheckpoint('OK')).toBeNull();
    expect(parseCheckpoint('  ok, pode seguir')).toBeNull();
    expect(parseCheckpoint('INTERVIR: Qual a dose do AAS?')).toBe('Qual a dose do AAS?');
    expect(parseCheckpoint('**INTERVIR:** E a pressão?')).toBe('E a pressão?');
    expect(parseCheckpoint('INTERVIR:   ')).toBeNull();
  });
});

describe('patientView', () => {
  it('tira da conversa do paciente a fala que o preceptor interrompeu', () => {
    const history = [
      { role: 'student' as const, text: 'Bom dia' },
      { role: 'patient' as const, text: 'Bom dia, doutor' },
      { role: 'student' as const, text: 'Vou dar nitrato' },
      { role: 'patient' as const, text: PATIENT_SILENT },
      { role: 'student' as const, text: 'Toma Viagra?' },
    ];
    expect(patientView(history).map((t) => t.text)).toEqual(['Bom dia', 'Bom dia, doutor', 'Toma Viagra?']);
    expect(CLIENT_PATIENT_SILENT).toBe(PATIENT_SILENT);
  });

  it('o preceptor pode insistir em risco de morte e o feedback tem meta de 350 a 450 palavras', () => {
    expect(buildCheckpointSystem(EMERG_DOR_TORACICA)).toContain('interrompa de novo');
    expect(buildPreceptorSystem(EMERG_DOR_TORACICA)).toContain('350 a 450 palavras');
    expect(buildPatientSystem(UBS_HIPERTENSAO)).toContain('Não invente detalhes');
  });
});

describe('atendimento livre (modo free)', () => {
  it('o preceptor sabe que o aluno pode pedir exames, e cada caso tem exames', () => {
    expect(buildCheckpointSystem(EMERG_DOR_TORACICA, 'free')).toContain('pode pedir exame físico e exames');
    expect(buildCheckpointSystem(EMERG_DOR_TORACICA, 'free')).not.toContain('só a conversa é simulada');
    expect(buildPreceptorSystem(UBS_HIPERTENSAO, 'free')).toContain('O que ele não pediu');
    expect(buildPreceptorSystem(UBS_HIPERTENSAO)).toContain('só a conversa foi simulada');
    for (const c of [UBS_HIPERTENSAO, EMERG_DOR_TORACICA]) {
      expect(c.exams.length).toBeGreaterThan(0);
      expect(unknownCaseExams(c)).toEqual([]);
    }
    expect(buildPatientSystem(EMERG_DOR_TORACICA)).not.toContain('V4R');
  });
});

describe('pedir ajuda ao preceptor', () => {
  it('a dica não entrega o diagnóstico e só usa fatos já revelados', () => {
    const sys = buildHelpSystem(UBS_HIPERTENSAO);
    expect(sys).toContain('PRÓXIMO passo');
    expect(sys).toContain('Nunca diga o diagnóstico final');
    expect(sys).toContain('nunca revele sintomas');
  });

  it('a transcrição inclui exames e ajudas recebidos depois da última fala', () => {
    const history = sanitizeHistory([{ role: 'student', text: 'Boa noite' }, { role: 'patient', text: 'Boa noite' }])!;
    const text = formatTranscript(EMERG_DOR_TORACICA, history, [{ turn: 1, kind: 'event', text: 'ECG de 12 derivações: supra' }]);
    expect(text.endsWith('[Sistema] ECG de 12 derivações: supra')).toBe(true);
  });
});

describe('paciente se porta como paciente', () => {
  it('não age como anfitrião do médico', () => {
    expect(buildPatientSystem(UBS_HIPERTENSAO)).toContain('não aja como anfitrião');
  });
});

describe('formato do feedback', () => {
  it('pede os quatro títulos fixos que a tela e o PDF organizam em seções', () => {
    const sys = buildPreceptorSystem(UBS_HIPERTENSAO, 'free');
    for (const t of ['## O que foi bem', '## O que faltou', '## Condutas perigosas ou incompletas', '## Para o próximo atendimento']) expect(sys).toContain(t);
  });
});
