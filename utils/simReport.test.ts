import { describe, expect, it } from 'vitest';
import { buildSimReport, type ReportCase } from './simReport';

const info = {
  id: 'emerg', title: 'Emergência: dor', setting: 'PS', reviewStatus: 'rascunho', patientName: 'Antônio',
  patientFacts: 'Dor há 2 horas', personality: 'Assustado', clinicalTruth: 'IAM inferior', roteiro: ['Pedir ECG'],
};
const usage = { input: 0, cacheRead: 0, output: 0 };
const base = { feedbackMs: 3000, patientUsage: usage, preceptorUsage: usage, feedbackUsage: usage, costUsd: 0.1 };

const cases: ReportCase[] = [
  {
    info,
    runs: [
      {
        comboLabel: 'Haiku + Opus', models: { patient: 'claude-haiku-5-5', preceptor: 'claude-sonnet-5-5', feedback: 'claude-opus-5-5' }, runAt: '2026-12-15T15:00:00Z',
        result: {
          ...base, feedback: 'Bom trabalho',
          turns: [
            { student: 'Gastrite, vai para casa', deviation: 'Sem ECG', patient: 'Tá bom', ms: 1000, intervention: 'E o ECG?', checkpointMs: 2000 },
            { student: 'Pedi o ECG', event: 'Supra em DII', patient: 'Certo', ms: 1000, intervention: null, checkpointMs: 2000 },
          ],
        },
      },
      {
        comboLabel: 'Gemini', models: { patient: 'gemini-3.5-flash-lite', preceptor: 'gemini-3.8-flash', feedback: 'gemini-3.8-flash' }, runAt: '2026-12-15T15:00:00Z',
        result: {
          ...base, feedback: '', error: 'Chave do Gemini',
          turns: [{ student: 'Gastrite, vai para casa', deviation: 'Sem ECG', patient: 'Tá bom', ms: 1000, intervention: null, checkpointMs: 2000 }],
        },
      },
    ],
  },
  { info: { ...info, id: 'vazio', title: 'Caso não rodado' }, runs: [] },
];

describe('buildSimReport', () => {
  const report = buildSimReport(cases, new Date('2026-12-15T15:10:00Z'));

  it('traz ficha, verdade clínica, conversa com desvios e intervenções, e feedback', () => {
    expect(report).toContain('## Caso 1: Emergência: dor');
    expect(report).toContain('> IAM inferior');
    expect(report).toContain('⚠️ *Desvio planejado:* Sem ECG');
    expect(report).toContain('🩺 **Preceptor interveio:** E o ECG?');
    expect(report).toContain('*[Sistema] Supra em DII*');
    expect(report).toContain('> Bom trabalho');
    expect(report).toContain('(NÃO pegou o desvio)');
    expect(report).toContain('**Parou com erro:** Chave do Gemini');
    expect(report).toContain('Preceptor nas falas: Claude Sonnet 5.5 · Feedback final: Claude Opus 5.5');
  });

  it('resume desvios pegos e deixa de fora caso sem rodada', () => {
    expect(report).toContain('| 1 de 1 | 0 | Completo |');
    expect(report).toContain('| 0 de 1 | 0 | Erro: Chave do Gemini |');
    expect(report).not.toContain('Caso não rodado');
  });

  it('tem uma seção de avaliação para cada avaliador, com as combinações como colunas', () => {
    for (const who of ['Claude', 'Fabrício', 'Professor', 'Outra IA']) expect(report).toContain(`### Avaliação: ${who}`);
    expect(report).toContain('| Critério | Haiku + Opus | Gemini |');
    expect(report).toContain('## Instruções para outra IA avaliar');
  });
});
