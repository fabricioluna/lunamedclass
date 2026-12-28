import { describe, expect, it } from 'vitest';
import { buildDraftMessage, parseDraftResponse, sanitizeDraftRequest } from './bankDraftPrompt';

const request = {
  area: 'Clínica Médica', subarea: 'Cardiologia', theme: 'IAM', type: 'management', difficulty: 2, count: 2, source: '', avoid: ['Homem de 58 anos'],
};
const option = (texto: string, correta = false) => ({ texto, correta, porque: correta ? '' : `erro ${texto}` });
const draft = {
  tema: 'IAM', enunciado: 'Caso?', alternativas: [option('A', true), option('B'), option('C'), option('D')],
  explicacao: 'Porque.', referencias: [{ texto: 'SBC, diretriz', ano: 2025 }, { texto: 'Sem ano', ano: 'x' }, { ano: 2020 }],
};

describe('pedido de rascunho', () => {
  it('aceita o normal e recusa quantidade, tipo ou tema inválidos', () => {
    expect(sanitizeDraftRequest(request)).toEqual(request);
    for (const bad of [{ count: 0 }, { count: 6 }, { count: 1.5 }, { type: 'toString' }, { difficulty: 4 }, { theme: ' ' }]) {
      expect(sanitizeDraftRequest({ ...request, ...bad })).toBeNull();
    }
    expect(sanitizeDraftRequest(null)).toBeNull();
  });
  it('só cita o trecho de fonte quando há um', () => {
    const clean = sanitizeDraftRequest(request)!;
    expect(buildDraftMessage(clean)).not.toContain('TRECHO');
    expect(buildDraftMessage(clean)).toContain('- Homem de 58 anos');
    expect(buildDraftMessage({ ...clean, source: 'Dose de 300 mg' })).toContain('Dose de 300 mg');
  });
});

describe('resposta da IA', () => {
  it('embaralha sem perder o gabarito nem trocar as explicações', () => {
    for (const random of [() => 0, () => 0.5, () => 0.99]) {
      const [q] = parseDraftResponse(`Aqui:\n${JSON.stringify([draft])}`, random);
      expect(q.options[q.answer]).toBe('A');
      q.options.forEach((text, i) => expect(q.optionNotes[i]).toBe(text === 'A' ? '' : `erro ${text}`));
      expect(q.references).toEqual([{ text: 'SBC, diretriz', year: 2025 }, { text: 'Sem ano', year: null }]);
    }
  });
  it('descarta questão sem gabarito único ou com menos de 4 alternativas', () => {
    const two = { ...draft, alternativas: [option('A', true), option('B', true), option('C'), option('D')] };
    const three = { ...draft, alternativas: draft.alternativas.slice(0, 3) };
    expect(parseDraftResponse(JSON.stringify([two, three, draft]))).toHaveLength(1);
  });
  it('avisa quando não veio JSON', () => {
    expect(() => parseDraftResponse('Não posso ajudar')).toThrow();
  });
});
