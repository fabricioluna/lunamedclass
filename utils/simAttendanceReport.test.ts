import { describe, expect, it } from 'vitest';
import { applyFreeHelp, applyFreeTurn, newFreeSession } from './freeSim';
import { buildAttendanceReport, feedbackBlocks, pdfSafeText } from './simAttendanceReport';
import { SIM_CASE_IMAGES } from './simImages';
import type { SimCaseInfo } from './simComparison';

const info: SimCaseInfo = {
  id: 'emerg-iam-inferior-vd', title: 'Emergência: dor epigástrica (IAM)', setting: 'PS, 21h.', reviewStatus: 'rascunho',
  patientName: 'Antônio', patientFacts: '', personality: '', clinicalTruth: '', roteiro: [],
};
const models = { patient: 'claude-haiku-5-5', preceptor: 'claude-sonnet-5-5', feedback: 'claude-opus-5-5' };
const usage = { input: 10, cacheRead: 0, output: 5 };

describe('pdfSafeText', () => {
  it('tira Markdown e troca símbolos que a fonte do PDF não desenha', () => {
    expect(pdfSafeText('## Pontos fortes\n- **AAS** 300 mg → ok ≥ 90 🙂')).toBe('Pontos fortes\n• AAS 300 mg -> ok >= 90');
    expect(pdfSafeText('Ação “certa” – sim')).toBe('Ação “certa” – sim');
  });
});

describe('buildAttendanceReport', () => {
  it('monta a conversa com resultados, ECG como imagem, ajuda e intervenção, sem a resposta descartada', () => {
    let s = { ...newFreeSession(), pendingEvents: ['ECG de 12 derivações: Supra em DII, DIII e aVF.'] };
    s = applyFreeTurn(s, 'Vou dar AAS', { text: 'Tá bom', usage, ms: 1 }, { text: 'Pense no nitrato.', usage, ms: 1 });
    s = applyFreeHelp(s, { text: 'Pergunte sobre remédios.', usage, ms: 1 });
    s = { ...s, feedback: '**Bom** trabalho.' };
    const r = buildAttendanceReport(info, s, models, 0.1, SIM_CASE_IMAGES[info.id], '2026-12-15T21:00:00Z');

    expect(r.title).toBe('Emergência');
    expect(r.lines.map((l) => l.speaker)).toEqual(['resultado', 'aluno', 'preceptor', 'ajuda']);
    expect(r.lines[0]).toMatchObject({ text: 'ECG de 12 derivações: traçado abaixo.', image: '/plantao/emerg-dor-ecg-12.webp' });
    expect(r.lines.some((l) => l.text.includes('Tá bom'))).toBe(false);
    expect(r.feedback).toBe('Bom trabalho.');
    expect(r.facts.find((f) => f.label === 'Ajudas')?.value).toBe('1');
    expect(r.portrait).toBe('/plantao/emerg-dor-neutro.webp');
  });
});

describe('feedbackBlocks', () => {
  it('marca títulos e separa parágrafos', () => {
    expect(feedbackBlocks('## Pontos fortes\n- **AAS** certo\n\n**Para melhorar:**\nTexto')).toEqual([
      { text: 'Pontos fortes', heading: true },
      { text: '• AAS certo', heading: false },
      { text: 'Para melhorar:', heading: true },
      { text: 'Texto', heading: false },
    ]);
  });
});
