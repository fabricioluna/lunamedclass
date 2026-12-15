import { describe, expect, it } from 'vitest';
import { boldSpans, parseFeedback } from './feedbackSections';

describe('parseFeedback', () => {
  it('separa as quatro seções do formato pedido ao preceptor', () => {
    const text = `## O que foi bem
- **Acolhimento** claro.
- Pediu o ECG cedo.

## O que faltou
- Perguntar sobre sildenafil.

## Condutas perigosas ou incompletas
- Nitrato com PA 94x58.

## Para o próximo atendimento
- Pergunte sempre sobre PDE-5 antes de nitrato.`;
    const s = parseFeedback(text);
    expect(s.map((x) => x.kind)).toEqual(['bem', 'faltou', 'perigo', 'proximo']);
    expect(s[0].items).toEqual(['**Acolhimento** claro.', 'Pediu o ECG cedo.']);
  });

  it('reconhece títulos em negrito ou numerados e junta texto solto numa seção geral', () => {
    const s = parseFeedback('Bom atendimento no geral.\n\n**Pontos fortes:**\n1. Explicou bem.\n\n2. Sugestão prática para o próximo atendimento\n- Treine a dose do AAS.');
    expect(s.map((x) => [x.kind, x.title])).toEqual([
      ['geral', 'Feedback'],
      ['bem', 'O que foi bem'],
      ['proximo', 'Para o próximo atendimento'],
    ]);
    expect(s[1].items).toEqual(['Explicou bem.']);
  });
});

describe('boldSpans', () => {
  it('marca o negrito', () => {
    expect(boldSpans('Use **AAS 300 mg** mastigado')).toEqual([
      { text: 'Use ', bold: false },
      { text: 'AAS 300 mg', bold: true },
      { text: ' mastigado', bold: false },
    ]);
  });
});
