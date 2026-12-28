import { describe, expect, it } from 'vitest';
import { DEFAULT_SUBAREAS, SUGGESTION_BATCH_SIZE } from '../../utils/classification';
import { buildClassifyMessage, buildClassifySystem, parseClassifyResponse, sanitizeClassifyRequest } from './classifyPrompt';

const item = { question: 'Qual artéria irriga o útero?', answer: 'Artéria uterina', theme: 'Anatomia' };
const request = { discipline: 'UCVII', items: [item, item, item], subareas: [...DEFAULT_SUBAREAS] };

describe('pedido', () => {
  it('aceita o pedido normal', () => {
    expect(sanitizeClassifyRequest(request)).toEqual(request);
  });

  it('recusa vazio, grande demais, questão sem texto e lista sem subárea válida', () => {
    expect(sanitizeClassifyRequest(null)).toBeNull();
    expect(sanitizeClassifyRequest({ ...request, items: [] })).toBeNull();
    expect(sanitizeClassifyRequest({ ...request, items: Array(SUGGESTION_BATCH_SIZE + 1).fill(item) })).toBeNull();
    expect(sanitizeClassifyRequest({ ...request, items: [{ ...item, question: ' ' }] })).toBeNull();
    expect(sanitizeClassifyRequest({ ...request, subareas: [{ id: 'x', label: 'X', areaId: 'nada' }] })).toBeNull();
  });

  it('leva a lista e as questões numeradas', () => {
    expect(buildClassifySystem(DEFAULT_SUBAREAS)).toContain('- go-parto: Parto e puerpério');
    expect(buildClassifyMessage(request)).toContain('3. [tema: Anatomia] Qual artéria irriga o útero?\nResposta certa: Artéria uterina');
  });
});

describe('resposta', () => {
  it('casa pelo número, mesmo fora de ordem e com texto em volta', () => {
    const raw = '```json\n[{"n":2,"subarea":"go-parto","certeza":false},{"n":1,"subarea":"basico-anatomia","certeza":true}]\n```';
    expect(parseClassifyResponse(raw, request)).toEqual([
      { subareaId: 'basico-anatomia', sure: true }, { subareaId: 'go-parto', sure: false }, null,
    ]);
  });

  it('id inventado vira dúvida, nunca é aceito', () => {
    expect(parseClassifyResponse('[{"n":1,"subarea":"inventada","certeza":true},{"n":9,"subarea":"go-parto"}]', request)[0])
      .toEqual({ subareaId: null, sure: false });
  });

  it('sem array é erro', () => {
    expect(() => parseClassifyResponse('Não consigo.', request)).toThrow();
  });
});
